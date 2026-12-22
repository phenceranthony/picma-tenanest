import pg from 'pg';
export const pool = new pg.Pool({ connectionString: process.env.APP_DATABASE_URL, max: 3 });

/** The only way to reach landlord data. */
export async function asLandlord<T>(landlordId: string, fn: (db: pg.PoolClient) => Promise<T>) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query("SELECT set_config('app.landlord_id', $1, true)", [landlordId]);
    const out = await fn(db);
    await db.query('COMMIT');
    return out;
  } catch (e) { await db.query('ROLLBACK'); throw e; } finally { db.release(); }
}

/** Platform data. Call only after requireAdmin(). */
export async function asAdmin<T>(fn: (db: pg.PoolClient) => Promise<T>) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query("SET LOCAL app.admin = 'on'");
    const out = await fn(db);
    await db.query('COMMIT');
    return out;
  } catch (e) { await db.query('ROLLBACK'); throw e; } finally { db.release(); }
}
