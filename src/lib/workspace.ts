import { redirect } from 'next/navigation';
import { requireUser } from './auth';
import { asLandlord } from './db';

export const NAV: [string, string][] = [['/app', 'Dashboard'], ['/app/properties', 'Properties'], ['/app/buildings', 'Buildings'], ['/app/units', 'Units'],
  ['/app/tenants', 'Tenants'], ['/app/leases', 'Leases'], ['/app/team', 'Team'], ['/app/profile', 'Profile'], ['/account', 'My account']];

export async function landlordUser(write = false) {
  const u = await requireUser();
  if (!u.landlord_id) redirect('/super-admin');
  if (u.role === 'tenant') redirect('/tenant');
  if (write && !['landlord', 'manager', 'leasing'].includes(u.role)) redirect('/app?denied=1');
  return { ...u, landlord_id: u.landlord_id };
}
/** Run a change for this landlord, record it, and report success or failure on the page. */
export async function change(path: string, what: string, sql: [string, unknown[]][]) {
  const u = await landlordUser(true);
  let ok = true;
  try {
    await asLandlord(u.landlord_id, async (db) => {
      for (const [q, v] of sql) if (!(await db.query(q, v)).rowCount) throw new Error('nothing changed');
      await db.query('INSERT INTO audit_log(landlord_id,user_id,action) VALUES($1,$2,$3)', [u.landlord_id, u.user_id, what]);
    });
  } catch { ok = false; }
  redirect(`${path}?${ok ? 'saved' : 'failed'}=1`);
}
export const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim().slice(0, 20000);
