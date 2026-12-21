// Run this once with "npm run setup". It creates the tables and the private file bucket.
import fs from 'fs';
import { pool } from './db.js';
import { createBucket } from './storage.js';

try {
  const schemaFile = new URL('../schema.sql', import.meta.url);
  await pool.query(fs.readFileSync(schemaFile, 'utf8'));
  console.log('Tables are ready');

  await createBucket();
  console.log('File storage is ready');
} catch (err) {
  console.error('Setup failed:', err.message);
  process.exitCode = 1;
}
await pool.end();
