import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { checkCode } from '../src/lib/totp.ts';

test('platform data is closed without the admin flag', async () => {
  const app = new pg.Client({ connectionString: process.env.APP_DATABASE_URL });
  await app.connect();
  try {
    assert.equal((await app.query('SELECT * FROM landlords')).rowCount, 0);
    assert.equal((await app.query('SELECT * FROM settings')).rowCount, 0);
    await assert.rejects(app.query("INSERT INTO plans(name) VALUES('x')"));
    await assert.rejects(app.query('SELECT password_hash FROM users'));
  } finally { await app.end(); }
});
test('authenticator codes match the RFC 6238 vector', () => {
  assert.equal(checkCode('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', '287082', 59000), true);
  assert.equal(checkCode('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', '000000', 59000), false);
});
