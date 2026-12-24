import { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { ContactMessageDocument } from '../models/ContactMessage';
import { resolveSession, SESSION_COOKIE } from '../middleware/authMiddleware';

let io: Server | null = null;

export function initializeRealtime(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: (process.env.FRONTEND_ORIGIN || 'http://localhost:5173').split(',').map(origin => origin.trim()),
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token
      || socket.handshake.headers.cookie?.split(';').map(part => part.trim())
        .find(part => part.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
    if (typeof token !== 'string') {
      return next(new Error('Admin authentication required'));
    }

    try {
      const auth = await resolveSession(decodeURIComponent(token));
      if (auth?.user.role !== 'admin') return next(new Error('Admin access required'));
      return next();
    } catch {
      return next(new Error('Invalid or expired admin session'));
    }
  });

  io.on('connection', socket => {
    socket.join('admins');
  });

  return io;
}

export function emitContactCreated(contact: ContactMessageDocument) {
  if (!io) return;
  io.to('admins').emit('contact:created', {
    messageId: contact.messageId,
    fullName: contact.fullName,
    subject: contact.subject,
    message: contact.message,
    createdAt: contact.createdAt,
    isRead: contact.isRead,
  });
}

export function emitContactUpdated(contact: ContactMessageDocument) {
  io?.to('admins').emit('contact:updated', {
    messageId: contact.messageId,
    isRead: contact.isRead,
    status: contact.status,
  });
}
