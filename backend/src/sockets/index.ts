import { Server as HttpServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import { env } from '../config/env';
import { verifyAccessToken } from '../utils/jwt';

let ioInstance: SocketServer | null = null;

export function initSocketServer(httpServer: HttpServer): SocketServer {
  const io = new SocketServer(httpServer, {
    cors: {
      origin: env.corsOriginList,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token =
      typeof socket.handshake.auth?.token === 'string'
        ? socket.handshake.auth.token
        : undefined;

    if (!token) {
      return next(); // Allow anonymous listeners on public city alerts channel
    }

    try {
      const payload = verifyAccessToken(token);
      socket.data.user = payload;
      return next();
    } catch {
      return next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join('city:juba:public');

    if (socket.data.user?.sub) {
      socket.join(`user:${socket.data.user.sub}`);
    }

    socket.on('disconnect', () => {
      // Cleanup handled automatically by Socket.IO
    });
  });

  ioInstance = io;
  return io;
}

export function emitUserNotification(userId: string, event: string, payload: unknown) {
  ioInstance?.to(`user:${userId}`).emit(event, payload);
}

export function emitCityAlert(payload: unknown) {
  ioInstance?.to('city:juba:public').emit('city:alert', payload);
}
