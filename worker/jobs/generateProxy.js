import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import path from 'node:path';
import prisma from '../prisma.js';
import { getVideoPaths } from '../storage.js';

const execFileAsync = promisify(execFile);

const generateProxy = async (job) => {
  const { videoId, originalPath } = job.data;
  const ffmpegPath = process.env.FFMPEG_PATH || 'ffmpeg';
  const { proxyDir } = getVideoPaths(videoId);
  const proxyPath = path.join(proxyDir, 'proxy-720p.mp4');

  await execFileAsync(ffmpegPath, [
    '-y',
    '-i',
    originalPath,
    '-vf',
    'scale=-2:720',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '23',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    proxyPath
  ]);

  await prisma.video.update({
    where: { id: videoId },
    data: { proxyPath }
  });

  return { proxyPath };
};

export default generateProxy;
