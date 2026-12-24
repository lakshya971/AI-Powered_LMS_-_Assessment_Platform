import { Router } from 'express';
import { getAll, getOne } from '../db.js';
import { requireLogin, requireRole } from '../helpers.js';

// All routes in this file are for the admin only
const router = Router();
router.use(requireLogin, requireRole('admin'));

// List all accounts, waiting ones first
router.get('/users', async (req, res) => {
  res.json(
    await getAll(
      `SELECT id, name, email, role, status FROM users WHERE role <> 'admin'
       ORDER BY status = 'pending' DESC, role, id`
    )
  );
});

// Approve or block an account. An admin account cannot be changed from here.
router.patch('/users/:id', async (req, res) => {
  const status = req.body?.status;
  if (!['approved', 'blocked'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  const user = await getOne(
    "UPDATE users SET status = $1 WHERE id = $2 AND role <> 'admin' RETURNING id",
    [status, req.params.id]
  );
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ ok: true });
});

export default router;
