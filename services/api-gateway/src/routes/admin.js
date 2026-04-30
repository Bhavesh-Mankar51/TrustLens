import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { createAnalyst, getAnalysts, deleteAnalyst, getAllUsersWithTxnCount } from '../db/postgres.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/users', async (req, res) => {
  try {
    return res.json(await getAllUsersWithTxnCount());
  } catch (err) {
    console.error('[Admin] getUsers error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch users' });
  }
});

router.get('/analysts', async (req, res) => {
  try {
    return res.json(await getAnalysts());
  } catch (err) {
    console.error('[Admin] getAnalysts error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch analysts' });
  }
});

router.post('/analysts', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ error: 'name, email and password are required' });

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const id = 'ANL_' + uuidv4().replace(/-/g, '').slice(0, 8).toUpperCase();
    const analyst = await createAnalyst({ id, name, email, passwordHash });
    return res.status(201).json(analyst);
  } catch (err) {
    if (err.code === '23505')
      return res.status(409).json({ error: 'Email already registered' });
    console.error('[Admin] createAnalyst error:', err.message);
    return res.status(500).json({ error: 'Failed to create analyst' });
  }
});

router.delete('/analysts/:id', async (req, res) => {
  try {
    await deleteAnalyst(req.params.id);
    return res.json({ success: true });
  } catch (err) {
    console.error('[Admin] deleteAnalyst error:', err.message);
    return res.status(500).json({ error: 'Failed to delete analyst' });
  }
});

export default router;
