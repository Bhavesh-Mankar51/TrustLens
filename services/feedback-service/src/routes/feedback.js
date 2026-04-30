import { Router } from 'express';
import { z } from 'zod';
import { submitFeedback, getFlaggedTransactions, getDashboardStats } from '../db/postgres.js';

const router = Router();

const FeedbackSchema = z.object({
  transaction_id: z.string().min(1),
  label: z.union([z.literal(0), z.literal(1)]),
  analyst_id: z.string().default('analyst_1'),
  notes: z.string().max(500).optional(),
});

router.post('/', async (req, res) => {
  const result = FeedbackSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ error: 'Validation failed', details: result.error.flatten() });
  }

  const { transaction_id, label, analyst_id, notes } = result.data;
  const row = await submitFeedback({ transactionId: transaction_id, analystId: analyst_id, label, notes });

  console.log(`[Feedback] txn=${transaction_id} label=${label} (${label === 1 ? 'FRAUD' : 'FALSE_POSITIVE'}) analyst=${analyst_id}`);

  return res.json({ success: true, feedback: row });
});

router.get('/flagged', async (req, res) => {
  const rows = await getFlaggedTransactions(100);
  return res.json(rows);
});

router.get('/stats', async (req, res) => {
  const stats = await getDashboardStats();
  return res.json(stats);
});

export default router;
