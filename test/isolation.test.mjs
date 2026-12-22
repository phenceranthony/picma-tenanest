import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

test('Landlord A cannot read, change or link to Landlord B data', async () => {
  const owner = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
  const app = new pg.Client({ connectionString: process.env.APP_DATABASE_URL });
  await owner.connect(); await app.connect();
  const one = async (c, q, v) => (await c.query(q, v)).rows[0];
  const a = (await one(owner, "INSERT INTO landlords(name) VALUES('A') RETURNING id")).id;
  const b = (await one(owner, "INSERT INTO landlords(name) VALUES('B') RETURNING id")).id;
  const pb = (await one(owner, "INSERT INTO properties(landlord_id,name) VALUES($1,'B house') RETURNING id", [b])).id;
  try {
    assert.equal((await app.query('SELECT * FROM properties')).rowCount, 0);
    await app.query("SELECT set_config('app.landlord_id',$1,false)", [a]);
    assert.equal((await app.query('SELECT * FROM properties WHERE id=$1', [pb])).rowCount, 0);
    assert.equal((await app.query("UPDATE properties SET name='x' WHERE id=$1", [pb])).rowCount, 0);
    await assert.rejects(app.query("INSERT INTO properties(landlord_id,name) VALUES($1,'x')", [b]));
    await assert.rejects(app.query("INSERT INTO buildings(landlord_id,property_id,name) VALUES($1,$2,'x')", [a, pb]));
    await assert.rejects(app.query('SELECT * FROM users'));
  } finally {
    await owner.query('DELETE FROM properties WHERE landlord_id IN ($1,$2)', [a, b]);
    await owner.query('DELETE FROM landlords WHERE id IN ($1,$2)', [a, b]);
    await app.end(); await owner.end();
  }
});
