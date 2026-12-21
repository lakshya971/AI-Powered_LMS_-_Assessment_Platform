import pg from 'pg';
import { attachDatabasePool } from '@vercel/functions';

const url = process.env.DATABASE_URL;

// Supabase needs an encrypted connection, a Postgres on your own computer does not
export const pool = new pg.Pool({
  connectionString: url,
  ssl: url?.includes('localhost') ? false : { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 5000,
  connectionTimeoutMillis: 10000,
});

// Vercel puts the server to sleep when nobody uses it. This closes unused connections
// before that, so we never wake up with a dead one. On your own computer it does nothing.
attachDatabasePool(pool);

// If an idle connection drops, only log it. The pool opens a new one when needed.
pool.on('error', (err) => console.error('Database connection lost:', err.message));

// Run a query and get all rows. Values always go in $1, $2... to avoid SQL injection.
export async function getAll(sql, values) {
  const result = await pool.query(sql, values);
  return result.rows;
}

// Run a query and get only the first row (undefined if there is none)
export async function getOne(sql, values) {
  const rows = await getAll(sql, values);
  return rows[0];
}
