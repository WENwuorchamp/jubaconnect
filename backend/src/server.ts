import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { initSocketServer } from './sockets';

async function bootstrap() {
  const app = createApp();
  const httpServer = http.createServer(app);

  initSocketServer(httpServer);

  httpServer.listen(env.PORT, () => {
    console.log(`\n🌍 JubaConnect API running on http://localhost:${env.PORT}`);
    console.log(`📚 API Docs (Swagger): http://localhost:${env.PORT}/api/docs`);
    console.log(`🩺 Health Check:       http://localhost:${env.PORT}/api/v1/health\n`);
  });

  const shutdown = async (signal: string) => {
    console.log(`\n[${signal}] Shutting down JubaConnect API gracefully...`);
    httpServer.close(async () => {
      await prisma.$disconnect();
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
