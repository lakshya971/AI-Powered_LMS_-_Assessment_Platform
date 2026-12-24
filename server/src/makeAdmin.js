// Make an existing account the admin: npm run make-admin -- someone@example.com
// It is only possible from here, so nobody can become an admin from the website.
import { getOne, pool } from './db.js';

const email = (process.argv[2] || '').trim().toLowerCase();

// An instructor with courses would lose access to them, so that account is not allowed
const user = await getOne(
  `UPDATE users SET role = 'admin', status = 'approved'
   WHERE email = $1 AND NOT EXISTS (SELECT 1 FROM courses WHERE instructor_id = users.id)
   RETURNING email`,
  [email]
);

if (user) {
  console.log(`${user.email} is now an admin`);
} else {
  console.error('No account found with this email, or it already has courses');
  process.exitCode = 1;
}
await pool.end();
