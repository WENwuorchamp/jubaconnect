import { Server as HttpServer } from 'http';
import { Response } from 'express';
import { Server as SocketServer } from 'socket.io';
import { env } from '../config/env';
import { verifyAccessToken } from '../utils/jwt';

let ioInstance: SocketServer | null = null;
const sseClientsByUser = new Map<string, Set<Response>>();

export function registerSseClient(userId: string, res: Response) {
  let set = sseClientsByUser.get(userId);
  if (!set) {
    set = new Set();
    sseClientsByUser.set(userId, set);
  }
  set.add(res);

  res.on('close', () => {
    set?.delete(res);
    if (set && set.size === 0) {
      sseClientsByUser.delete(userId);
    }
  });
}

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

  const clients = sseClientsByUser.get(userId);
  if (clients && clients.size > 0) {
    const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of clients) {
      try {
        res.write(frame);
      } catch {
        clients.delete(res);
      }
    }
  }
}

export function emitCityAlert(payload: unknown) {
  ioInstance?.to('city:juba:public').emit('city:alert', payload);
}
