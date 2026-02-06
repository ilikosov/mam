import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import path from 'node:path';
import prisma from '../prisma.js';
import { getVideoPaths } from '../storage.js';

const execFileAsync = promisify(execFile);

const generateThumb = async (job) => {
  const { videoId, originalPath } = job.data;
  const ffmpegPath = process.env.FFMPEG_PATH || 'ffmpeg';
  const { thumbDir } = getVideoPaths(videoId);
  const thumbPath = path.join(thumbDir, 'thumb.jpg');

  await execFileAsync(ffmpegPath, [
    '-y',
    '-i',
    originalPath,
    '-ss',
    '00:00:01.000',
    '-vframes',
    '1',
    thumbPath
  ]);

  await prisma.video.update({
    where: { id: videoId },
    data: { thumbPath }
  });

  return { thumbPath };
};

export default generateThumb;
