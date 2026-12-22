import { readFileSync, readdirSync } from 'node:fs';
import { hash } from '@node-rs/argon2';
import pg from 'pg';
if (process.env.VERCEL_ENV === 'preview') { console.log('preview: migrations skipped'); process.exit(0); }
const url = process.env.DATABASE_URL_UNPOOLED;
if (!url) throw new Error('DATABASE_URL_UNPOOLED is not set');
const db = new pg.Client({ connectionString: url });
await db.connect();
try {
  await db.query('BEGIN');
  await db.query('SELECT pg_advisory_xact_lock(42)');
  await db.query('CREATE TABLE IF NOT EXISTS migrations(name text PRIMARY KEY)');
  for (const f of readdirSync('db').sort()) {
    if ((await db.query('SELECT 1 FROM migrations WHERE name=$1', [f])).rowCount) continue;
    await db.query(readFileSync(`db/${f}`, 'utf8'));
    await db.query('INSERT INTO migrations VALUES($1)', [f]);
    console.log('applied', f);
  }
  const { BOOTSTRAP_ADMIN_EMAIL: e, BOOTSTRAP_ADMIN_PASSWORD: p } = process.env;
  if (e && p) {
    if (p.length < 12) throw new Error('Admin password needs 12+ characters');
    await db.query("INSERT INTO users(email,password_hash,role) VALUES($1,$2,'super_admin') ON CONFLICT (email) DO NOTHING",
      [e.trim().toLowerCase(), await hash(p, { memoryCost: 19456, timeCost: 2, parallelism: 1 })]);
  }
  await db.query('COMMIT');
} catch (err) { await db.query('ROLLBACK'); throw err; } finally { await db.end(); }
