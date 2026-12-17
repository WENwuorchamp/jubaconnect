import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { initSocketServer } from './sockets';

async function bootstrap() {
  const app = createApp();
  const httpServer = http.createServer(app);
  const io = initSocketServer(httpServer);

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `\n❌ Port ${env.PORT} is already in use. Run "npm run dev" from the project root (it auto-clears stale ports) or free port ${env.PORT} with: fuser -k ${env.PORT}/tcp\n`
      );
      process.exit(1);
    }
    throw err;
  });

  httpServer.listen(env.PORT, () => {
    console.log(`\n🌍 JubaConnect API running on http://localhost:${env.PORT}`);
    console.log(`📚 API Docs (Swagger): http://localhost:${env.PORT}/api/docs`);
    console.log(`🩺 Health Check:       http://localhost:${env.PORT}/api/v1/health\n`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n[${signal}] Shutting down JubaConnect API gracefully...`);

    const forceExit = setTimeout(() => process.exit(0), 2000);
    forceExit.unref();

    io.close();
    httpServer.close(async () => {
      await prisma.$disconnect().catch(() => {});
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Failed to start JubaConnect backend:', err);
  process.exit(1);
});
