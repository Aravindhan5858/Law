import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bodyParser from 'body-parser';
import analyzeRouter from './routes/analyze';
import contactRouter from './routes/contact';
import searchRouter from './routes/search';
import legalAnalysisRouter from './routes/legalAnalysis';
import assaultAssistantRouter from './routes/assaultAssistant';
import complaintsRouter from './routes/complaints';
import { initializeSearchEngine } from './services/searchInitializer';
import adminContactRouter from './routes/adminContact';
import aiChatRouter from './routes/aiChat';
import authRouter from './routes/auth';

const app = express();
const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed'));
  },
  credentials: true,
}));
app.use(bodyParser.json({ limit: '100kb' }));
app.use((req, res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.get('origin');
    if (origin && !allowedOrigins.includes(origin)) return res.status(403).json({ error: 'Request origin is not allowed' });
  }
  return next();
});

// Initialize search engine on startup
initializeSearchEngine().catch((err: Error) => {
  console.error('[App] Failed to initialize search engine:', err);
});

app.get('/', (_req, res) => {
  res.json({
    name: 'Legal Case Advisor API',
    status: 'ok',
    health: '/api/health',
  });
});

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRouter);
app.use('/api/analyze', analyzeRouter);
app.use('/api/contact', contactRouter);
app.use('/api/admin/contact-messages', adminContactRouter);
app.use('/api/search', searchRouter);
app.use('/api/legal-analysis', legalAnalysisRouter);
app.use('/api/assault-assistant', assaultAssistantRouter);
app.use('/api/complaints', complaintsRouter);
app.use('/api', complaintsRouter);
app.use('/api/ai-chat', aiChatRouter);

export default app;
