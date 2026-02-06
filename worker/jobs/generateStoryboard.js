import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { readdir } from 'node:fs/promises';
import prisma from '../prisma.js';
import { getVideoPaths } from '../storage.js';

const execFileAsync = promisify(execFile);

const generateStoryboard = async (job) => {
  const { videoId, originalPath } = job.data;
  const ffmpegPath = process.env.FFMPEG_PATH || 'ffmpeg';
  const { storyboardDir } = getVideoPaths(videoId);
  const outputPattern = path.join(storyboardDir, 'frame-%04d.jpg');
  const interval = 10;

  await execFileAsync(ffmpegPath, [
    '-y',
    '-i',
    originalPath,
    '-vf',
    `fps=1/${interval},scale=320:-1`,
    outputPattern
  ]);

  const frames = await readdir(storyboardDir);

  await prisma.storyboard.upsert({
    where: { videoId },
    create: {
      videoId,
      path: storyboardDir,
      frameCount: frames.length,
      method: 'ffmpeg',
      interval
    },
    update: {
      path: storyboardDir,
      frameCount: frames.length,
      method: 'ffmpeg',
      interval
    }
  });

  await prisma.video.update({
    where: { id: videoId },
    data: { status: 'ready' }
  });

  return { frameCount: frames.length };
};

export default generateStoryboard;
