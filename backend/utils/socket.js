import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import Notification from '../models/Notification.js';

let io = null;

export function initSocket(httpServer, clientUrl) {
  io = new Server(httpServer, {
    cors: {
      origin: clientUrl || 'http://localhost:5173',
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Missing auth token'));
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret_change_me');
      socket.userId = String(decoded.id);
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
  });

  return io;
}

export function emitToUser(userId, event, payload) {
  if (!io || !userId) return;
  io.to(`user:${String(userId)}`).emit(event, payload);
}

export async function createAndEmitNotification({ userId, fromUser = null, type = 'reminder', message }) {
  const doc = await Notification.create({ userId, fromUser, type, message });
  emitToUser(userId, 'notification', doc);
  return doc;
}
