import { Worker } from 'bullmq';
import dotenv from 'dotenv';
import path from 'node:path';
import IORedis from 'ioredis';
import logger from './logger.js';
import prisma from './prisma.js';
import extractMetadata from './jobs/extractMetadata.js';
import generateProxy from './jobs/generateProxy.js';
import generateThumb from './jobs/generateThumb.js';
import generateStoryboard from './jobs/generateStoryboard.js';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const connection = new IORedis(process.env.REDIS_URL);
const queueName = 'video-pipeline';

const jobHandlers = {
  extractMetadata,
  generateProxy,
  generateThumb,
  generateStoryboard
};

const worker = new Worker(
  queueName,
  async (job) => {
    const handler = jobHandlers[job.name];
    if (!handler) {
      throw new Error(`No handler for job: ${job.name}`);
    }
    logger.info({ job: job.name, videoId: job.data.videoId }, 'Processing job');
    return handler(job);
  },
  { connection }
);

worker.on('failed', async (job, err) => {
  logger.error({ err, jobId: job?.id, name: job?.name }, 'Job failed');
  if (job?.data?.videoId) {
    await prisma.video.update({
      where: { id: job.data.videoId },
      data: { status: 'failed' }
    });
  }
});

worker.on('completed', (job) => {
  logger.info({ job: job.name, id: job.id }, 'Job completed');
});

process.on('SIGINT', async () => {
  await worker.close();
  await prisma.$disconnect();
  process.exit(0);
});
