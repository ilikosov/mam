import buildApp from './app.js';

const app = buildApp();

const port = Number(process.env.API_PORT) || 3000;
const host = '0.0.0.0';

const start = async () => {
  try {
    await app.listen({ port, host });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

start();
