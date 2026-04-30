import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getProducer } from '../config/kafka.js';
import { validateTransaction } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { getUserTransactions } from '../db/postgres.js';

const router = Router();
const TOPIC = process.env.KAFKA_TOPIC_TRANSACTIONS || 'transactions';

router.post('/', requireAuth, validateTransaction, async (req, res) => {
  const txn = {
    txn_id:      `TXN_${uuidv4().replace(/-/g, '').slice(0, 8).toUpperCase()}`,
    ...req.validatedBody,
    user_id:     req.user.id,
    timestamp:   req.validatedBody.timestamp || new Date().toISOString(),
    received_at: Date.now(),
  };

  try {
    const producer = await getProducer();
    await producer.send({
      topic: TOPIC,
      messages: [{ key: txn.user_id, value: JSON.stringify(txn) }],
    });
    console.log(`[Gateway] Queued ${txn.txn_id} | user=${txn.user_id} | ₹${txn.amount}`);
    return res.status(202).json({ txn_id: txn.txn_id, status: 'queued' });
  } catch (err) {
    console.error('[Gateway] Kafka produce error:', err.message);
    return res.status(503).json({ error: 'Service temporarily unavailable' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const txns = await getUserTransactions(req.user.id);
    return res.json(txns);
  } catch (err) {
    console.error('[Gateway] getUserTransactions error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch transactions' });
  }
});

router.get('/test/suspicious', async (req, res) => {
  const txn = {
    txn_id:      `TXN_TEST_${uuidv4().replace(/-/g, '').slice(0, 8).toUpperCase()}`,
    user_id:     'test-user-suspicious',
    amount:      98500,
    currency:    'INR',
    merchant:    'Unknown Merchant - Lagos, Nigeria',
    category:    'wire_transfer',
    device_id:   `device-new-${uuidv4().slice(0, 8)}`,
    ip_address:  '102.89.23.14',
    latitude:    6.5244,
    longitude:   3.3792,
    timestamp:   new Date().toISOString(),
    received_at: Date.now(),
  };
  try {
    const producer = await getProducer();
    await producer.send({ topic: TOPIC, messages: [{ key: txn.user_id, value: JSON.stringify(txn) }] });
    console.log(`[Gateway] Test suspicious txn queued: ${txn.txn_id}`);
    return res.status(202).json({ txn_id: txn.txn_id, status: 'queued', type: 'suspicious' });
  } catch (err) {
    return res.status(503).json({ error: 'Service temporarily unavailable' });
  }
});

router.get('/test/legit', async (req, res) => {
  const txn = {
    txn_id:      `TXN_TEST_${uuidv4().replace(/-/g, '').slice(0, 8).toUpperCase()}`,
    user_id:     'test-user-legit',
    amount:      450,
    currency:    'INR',
    merchant:    'Swiggy - Bangalore',
    category:    'food_delivery',
    device_id:   'device-trusted-abc123',
    ip_address:  '49.36.101.55',
    latitude:    12.9716,
    longitude:   77.5946,
    timestamp:   new Date().toISOString(),
    received_at: Date.now(),
  };
  try {
    const producer = await getProducer();
    await producer.send({ topic: TOPIC, messages: [{ key: txn.user_id, value: JSON.stringify(txn) }] });
    console.log(`[Gateway] Test legit txn queued: ${txn.txn_id}`);
    return res.status(202).json({ txn_id: txn.txn_id, status: 'queued', type: 'legit' });
  } catch (err) {
    return res.status(503).json({ error: 'Service temporarily unavailable' });
  }
});

export default router;
