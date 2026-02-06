import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import prisma from '../prisma.js';

const execFileAsync = promisify(execFile);

const extractMetadata = async (job) => {
  const { videoId, originalPath } = job.data;
  const ffprobePath = process.env.FFPROBE_PATH || 'ffprobe';

  const { stdout } = await execFileAsync(ffprobePath, [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_streams',
    '-show_format',
    originalPath
  ]);

  const metadata = JSON.parse(stdout);
  const videoStream = metadata.streams?.find((stream) => stream.codec_type === 'video');
  const duration = Number(metadata.format?.duration) || null;
  const resolution = videoStream ? `${videoStream.width}x${videoStream.height}` : null;
  const codec = videoStream?.codec_name || null;
  const size = Number(metadata.format?.size) || null;

  await prisma.video.update({
    where: { id: videoId },
    data: {
      duration,
      resolution,
      codec,
      size,
      status: 'processing'
    }
  });

  return { duration, resolution, codec, size };
};

export default extractMetadata;
