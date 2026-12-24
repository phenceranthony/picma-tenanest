import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

test('registration creates a pending, isolated workspace', async () => {
  const app = new pg.Client({ connectionString: process.env.APP_DATABASE_URL });
  const owner = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
  await app.connect(); await owner.connect();
  try {
    await app.query("SELECT register_landlord('R','c','r@test.local','1','UG','UGX','','x')");
    const l = (await owner.query("SELECT l.id, l.status FROM landlords l JOIN users u ON u.landlord_id=l.id WHERE u.email='r@test.local'")).rows[0];
    assert.equal(l.status, 'pending');
    assert.equal((await app.query("SELECT * FROM auth_user('r@test.local')")).rowCount, 0);
    assert.equal((await app.query('SELECT * FROM audit_log')).rowCount, 0);
    await app.query("SELECT set_config('app.landlord_id',$1,false)", [l.id]);
    assert.equal((await app.query('SELECT * FROM landlords')).rowCount, 1);
    assert.equal((await app.query('SELECT email FROM users')).rowCount, 1);
  } finally { await app.end(); await owner.end(); }
});
