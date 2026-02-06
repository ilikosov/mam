import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import prisma from '../services/prisma.js';
import { ensureVideoDirs, getVideoPaths, storageRoot } from '../services/storage.js';
import { enqueueVideoPipeline } from '../services/queue.js';
import authorize from '../middlewares/auth.js';

const execFileAsync = promisify(execFile);

const buildVideoListFilter = ({ q, tags }) => {
  const where = {};
  if (q) {
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } }
    ];
  }
  if (tags && tags.length > 0) {
    where.tags = {
      some: { tag: { name: { in: tags } } }
    };
  }
  return where;
};

const videosRoutes = async (fastify) => {
  fastify.post('/upload', { preHandler: authorize(['admin', 'editor']) }, async (request, reply) => {
    const data = await request.file();
    if (!data) {
      return reply.code(400).send({ message: 'File required' });
    }

    const videoId = randomUUID();
    const videoPaths = await ensureVideoDirs(videoId);
    const originalFileName = data.filename || 'original.bin';
    const originalPath = path.join(videoPaths.originalDir, originalFileName);

    await pipeline(data.file, createWriteStream(originalPath));

    const video = await prisma.video.create({
      data: {
        id: videoId,
        title: path.parse(originalFileName).name,
        originalPath,
        status: 'processing'
      }
    });

    await enqueueVideoPipeline({ videoId: video.id, originalPath });

    reply.code(201).send(video);
  });

  fastify.post('/download', { preHandler: authorize(['admin', 'editor']) }, async (request, reply) => {
    const { url, title } = request.body;
    if (!url) {
      return reply.code(400).send({ message: 'URL required' });
    }

    const videoId = randomUUID();
    const videoPaths = await ensureVideoDirs(videoId);
    const originalPath = path.join(videoPaths.originalDir, `${videoId}.mp4`);
    const ytdlpPath = process.env.YTDLP_PATH || 'yt-dlp';

    await execFileAsync(ytdlpPath, ['-o', originalPath, url]);

    const video = await prisma.video.create({
      data: {
        id: videoId,
        title: title || `download-${videoId}`,
        originalPath,
        status: 'processing'
      }
    });

    await enqueueVideoPipeline({ videoId: video.id, originalPath });

    reply.code(201).send(video);
  });

  fastify.get('/', { preHandler: authorize(['admin', 'editor', 'viewer']) }, async (request) => {
    const { q, tags, page = 1, pageSize = 20 } = request.query;
    const tagList = tags ? tags.split(',').map((tag) => tag.trim()).filter(Boolean) : [];
    const where = buildVideoListFilter({ q, tags: tagList });
    const skip = (Number(page) - 1) * Number(pageSize);

    const [items, total] = await Promise.all([
      prisma.video.findMany({
        where,
        include: {
          tags: { include: { tag: true } },
          storyboard: true,
          versions: true
        },
        skip,
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' }
      }),
      prisma.video.count({ where })
    ]);

    return { items, total, page: Number(page), pageSize: Number(pageSize) };
  });

  fastify.post('/:id/versions', { preHandler: authorize(['admin', 'editor']) }, async (request, reply) => {
    const { id } = request.params;
    const data = await request.file();
    if (!data) {
      return reply.code(400).send({ message: 'File required' });
    }

    const video = await prisma.video.findUnique({ where: { id } });
    if (!video) {
      return reply.code(404).send({ message: 'Video not found' });
    }

    const videoPaths = await ensureVideoDirs(id);
    const versionFileName = data.filename || `${Date.now()}.bin`;
    const versionPath = path.join(videoPaths.versionsDir, versionFileName);

    await pipeline(data.file, createWriteStream(versionPath));

    const version = await prisma.version.create({
      data: {
        videoId: id,
        path: versionPath,
        note: request.body?.note
      }
    });

    reply.code(201).send(version);
  });

  fastify.get('/:id/stream', { preHandler: authorize(['admin', 'editor', 'viewer']) }, async (request, reply) => {
    const { id } = request.params;
    const video = await prisma.video.findUnique({ where: { id } });
    if (!video?.proxyPath) {
      return reply.code(404).send({ message: 'Proxy video not ready' });
    }

    const range = request.headers.range;
    const fileStat = await stat(video.proxyPath);
    const fileSize = fileStat.size;

    if (range) {
      const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
      const start = Number(startStr);
      const end = endStr ? Number(endStr) : fileSize - 1;
      const chunkSize = end - start + 1;

      reply
        .code(206)
        .header('Content-Range', `bytes ${start}-${end}/${fileSize}`)
        .header('Accept-Ranges', 'bytes')
        .header('Content-Length', chunkSize)
        .header('Content-Type', 'video/mp4');

      return reply.send(createReadStream(video.proxyPath, { start, end }));
    }

    reply
      .header('Content-Length', fileSize)
      .header('Content-Type', 'video/mp4');

    return reply.send(createReadStream(video.proxyPath));
  });

  fastify.get('/:id/storyboard', { preHandler: authorize(['admin', 'editor', 'viewer']) }, async (request, reply) => {
    const { id } = request.params;
    const video = await prisma.video.findUnique({ where: { id }, include: { storyboard: true } });
    if (!video?.storyboard) {
      return reply.code(404).send({ message: 'Storyboard not ready' });
    }

    const storyboardDir = path.join(storageRoot, 'videos', id, 'storyboard');
    const frames = await readdir(storyboardDir);

    reply.send({ frames, metadata: video.storyboard });
  });
};

export default videosRoutes;
