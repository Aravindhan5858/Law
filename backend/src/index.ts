import 'dotenv/config';
import app from './app';
import mongoose from 'mongoose';
import { createServer } from 'http';
import { initializeRealtime } from './services/realtimeService';
import { getAuthSecret } from './middleware/authMiddleware';

const port = process.env.PORT || 4000;

async function start() {
  getAuthSecret();
  if (process.env.MONGODB_URI) {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');
  } else {
    console.warn('MONGODB_URI is not configured; contact storage is unavailable.');
  }
  app.set('trust proxy', process.env.NODE_ENV === 'production' ? 1 : false);

  const httpServer = createServer(app);
  initializeRealtime(httpServer);
  httpServer.listen(port, () => {
    console.log(`Backend listening on http://localhost:${port}`);
  });
}

start().catch((error: unknown) => {
  console.error('Failed to start backend:', error);
  process.exitCode = 1;
});
