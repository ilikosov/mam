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

export { storageRoot, getVideoPaths };
