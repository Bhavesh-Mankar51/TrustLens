import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';

import authRoutes        from './routes/auth.js';
import adminRoutes       from './routes/admin.js';
import transactionRoutes from './routes/transactions.js';
import { disconnectProducer } from './config/kafka.js';
import { upsertAdmin }       from './db/postgres.js';

const app  = express();
const PORT = process.env.PORT || 3001;

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'api-gateway' }));
app.use('/auth',              authRoutes);
app.use('/admin',             adminRoutes);
app.use('/api/transactions',  transactionRoutes);

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  console.error('[Gateway] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

async function initAdmin() {
  try {
    const email    = process.env.ADMIN_EMAIL    || 'admin@trustlens.com';
    const password = process.env.ADMIN_PASSWORD || 'Admin@123';
    const hash     = await bcrypt.hash(password, 10);
    await upsertAdmin(email, hash);
    console.log(`[Gateway] Admin ready → ${email}`);
  } catch (err) {
    console.error('[Gateway] Admin init failed:', err.message);
  }
}

const server = app.listen(PORT, async () => {
  console.log(`[API Gateway] Listening on port ${PORT}`);
  setTimeout(initAdmin, 3000);
});

const shutdown = async () => {
  console.log('[API Gateway] Shutting down...');
  await disconnectProducer();
  server.close(() => process.exit(0));
};
process.on('SIGTERM', shutdown);
process.on('SIGINT',  shutdown);
