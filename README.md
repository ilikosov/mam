# mam-node

Media Asset Manager API + Worker stack built with Fastify, Prisma, PostgreSQL, Redis/BullMQ, and FFmpeg tooling.

## Requirements

- Node.js 20+
- PostgreSQL 16+
- Redis 7+
- FFmpeg/ffprobe
- yt-dlp

## Project Structure

```
api/        Fastify API service
worker/     BullMQ worker service
prisma/     Prisma schema
storage/    Video storage root
```

## Setup

1. Copy environment variables:

```bash
cp .env.example .env
```

2. Start PostgreSQL and Redis:

```bash
docker-compose up -d
```

3. Install dependencies:

```bash
cd api
npm install
cd ../worker
npm install
```

4. Generate Prisma client and apply migrations (create your own migration):

```bash
cd ../api
npx prisma generate
npx prisma migrate dev --name init
```

5. Start services:

```bash
# API
cd api
npm run start

# Worker
cd ../worker
npm run start
```

## Core Endpoints

- `POST /auth/register`
- `POST /auth/login`
- `POST /videos/upload`
- `POST /videos/download`
- `GET /videos`
- `POST /videos/:id/versions`
- `GET /videos/:id/stream`
- `GET /videos/:id/storyboard`

## Storage Layout

```
storage/videos/{videoId}/
  original/
  proxy/
  thumb/
  storyboard/
  versions/
```

## Processing Pipeline

BullMQ flow (child -> parent):

1. Extract metadata (ffprobe)
2. Generate proxy (ffmpeg 720p H.264)
3. Generate thumbnail
4. Generate storyboard (frames every 10s)
5. Update video status

## Notes

- Ensure `FFMPEG_PATH`, `FFPROBE_PATH`, and `YTDLP_PATH` are available in your PATH or set explicitly.
- The API uses JWT roles: `admin`, `editor`, `viewer`.
