import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

test('a tenant sees and signs only their own sent lease', async () => {
  const app = new pg.Client({ connectionString: process.env.APP_DATABASE_URL });
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
  await app.connect(); await db.connect();
  const id = async (q, v) => (await db.query(q + ' RETURNING id', v)).rows[0].id;
  try {
    const l = await id("INSERT INTO landlords(name,status) VALUES('T','active')");
    const p = await id("INSERT INTO properties(landlord_id,name) VALUES($1,'p')", [l]);
    const b = await id("INSERT INTO buildings(landlord_id,property_id,name) VALUES($1,$2,'b')", [l, p]);
    const unit = await id("INSERT INTO units(landlord_id,building_id,number) VALUES($1,$2,'1')", [l, b]);
    const leases = [];
    for (const n of ['one', 'two']) {
      const u = await id("INSERT INTO users(landlord_id,email,password_hash,role) VALUES($1,$2,'x','tenant')", [l, `${n}@t.test`]);
      const t = await id('INSERT INTO tenants(landlord_id,name,user_id) VALUES($1,$2,$3)', [l, n, u]);
      leases.push(await id("INSERT INTO leases(landlord_id,unit_id,tenant_id,starts,status,body) VALUES($1,$2,$3,'2027-01-01','sent','terms')", [l, unit, t]));
      await app.query('SELECT auth_start($1,$2)', [u, `hash-${n}`]);
    }
    assert.deepEqual((await app.query("SELECT id FROM tenant_leases('hash-one')")).rows.map((r) => r.id), [leases[0]]);
    assert.equal((await app.query("SELECT tenant_sign('hash-one',$1,'One Person') ok", [leases[1]])).rows[0].ok, false);
    assert.equal((await app.query("SELECT tenant_sign('hash-one',$1,'One Person') ok", [leases[0]])).rows[0].ok, true);
  } finally { await app.end(); await db.end(); }
});
