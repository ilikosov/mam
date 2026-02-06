import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const storageRoot = process.env.STORAGE_PATH || path.resolve('storage');

const getVideoPaths = (videoId) => {
  const base = path.join(storageRoot, 'videos', videoId);
  return {
    base,
    originalDir: path.join(base, 'original'),
    proxyDir: path.join(base, 'proxy'),
    thumbDir: path.join(base, 'thumb'),
    storyboardDir: path.join(base, 'storyboard'),
    versionsDir: path.join(base, 'versions')
  };
};

const ensureVideoDirs = async (videoId) => {
  const paths = getVideoPaths(videoId);
  await Promise.all(
    Object.values(paths).map((dir) => mkdir(dir, { recursive: true }))
  );
  return paths;
};

export { storageRoot, getVideoPaths, ensureVideoDirs };
