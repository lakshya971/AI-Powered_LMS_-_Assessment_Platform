import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { getOne } from '../db.js';
import { cleanText, loadUser } from '../helpers.js';

const router = Router();

// Limit login and register tries so passwords cannot be guessed again and again
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: { error: 'Too many tries, please wait 15 minutes' },
});

// Save the login token in an httpOnly cookie, so JavaScript in the browser cannot read it
function sendLogin(res, user) {
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '1d' });

  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000,
  });
  res.json({ id: user.id, name: user.name, role: user.role, status: user.status });
}

// Create a new account
router.post('/register', authLimit, async (req, res) => {
  const name = cleanText(req.body?.name);
  const email = cleanText(req.body?.email).toLowerCase();
  const { password, role } = req.body || {};

  // Check all the fields before saving
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a name and a valid email' });
  }
  if (typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }
  if (role !== 'instructor' && role !== 'student') {
    return res.status(400).json({ error: 'Please choose a role' });
  }

  // Anyone can join as a student, but an instructor has to wait for the admin
  const status = role === 'student' ? 'approved' : 'pending';

  // Store only the hash of the password, never the password itself
  const hash = await bcrypt.hash(password, 10);

  // If the email is already there, nothing is saved and we get no row back
  const user = await getOne(
    `INSERT INTO users (name, email, password_hash, role, status) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (email) DO NOTHING RETURNING id, name, role, status`,
    [name, email, hash, role, status]
  );
  if (!user) {
    return res.status(409).json({
      error: 'This email is already registered. Please login or use another email.',
    });
  }
  sendLogin(res, user);
});

// Login with email and password
router.post('/login', authLimit, async (req, res) => {
  const email = cleanText(req.body?.email).toLowerCase();
  const password = String(req.body?.password || '');

  // Same message for wrong email and wrong password, so nobody can find who is registered
  const user = await getOne('SELECT * FROM users WHERE email = $1', [email]);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  sendLogin(res, user);
});

// Remove the login cookie
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

// Tell the frontend who is logged in (used when the page is refreshed)
router.get('/me', loadUser, (req, res) => res.json(req.user));

export default router;
