import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import dotenv from 'dotenv';
import path from 'node:path';
import logger from './services/logger.js';
import authRoutes from './routes/auth.js';
import videosRoutes from './routes/videos.js';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const buildApp = () => {
  const app = Fastify({ logger });

  app.register(cors, { origin: true });
  app.register(multipart, { limits: { fileSize: 1024 * 1024 * 1024 } });
  app.register(jwt, { secret: process.env.JWT_SECRET || 'change-me' });

  app.get('/health', async () => ({ status: 'ok' }));

  app.register(authRoutes, { prefix: '/auth' });
  app.register(videosRoutes, { prefix: '/videos' });

  return app;
};

export default buildApp;
