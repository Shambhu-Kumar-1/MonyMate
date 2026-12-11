import 'dotenv/config';
import http from 'http';
import express from 'express';
import cors from 'cors';

import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import friendRoutes from './routes/friendRoutes.js';
import groupRoutes from './routes/groupRoutes.js';
import expenseRoutes from './routes/expenseRoutes.js';
import settlementRoutes from './routes/settlementRoutes.js';
import walletRoutes from './routes/walletRoutes.js';
import ocrRoutes from './routes/ocrRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import inviteRoutes from './routes/inviteRoutes.js';
import { stripeWebhookHandler } from './controller/walletController.js';
import { startReminderCron } from './jobs/reminderCron.js';
import { initSocket } from './utils/socket.js';

const app = express();
const server = http.createServer(app);

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);

// Stripe webhook must receive raw body before express.json()
app.post(
  '/api/wallet/webhook',
  express.raw({ type: 'application/json' }),
  stripeWebhookHandler
);

app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'MonyMate API' });
});

app.use('/api/auth', authRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/settlements', settlementRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/ocr', ocrRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/invites', inviteRoutes);

initSocket(server, process.env.CLIENT_URL);

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    startReminderCron();
    server.listen(PORT, () => {
      console.log(`MonyMate backend running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  });
