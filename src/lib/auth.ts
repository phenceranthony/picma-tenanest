import { createHash, randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { pool } from './db';
import { checkCode, open, seal } from './totp';

const sha = (t: string) => createHash('sha256').update(t).digest('hex');
const dummy = hash('unused-password');

export async function signIn(email: string, password: string, otp = '') {
  const e = email.trim().toLowerCase().slice(0, 254);
  if (Number((await pool.query('SELECT auth_attempt($1) n', [e])).rows[0].n) > 10) return false;
  const u = (await pool.query('SELECT * FROM auth_user($1)', [e])).rows[0];
  const ok = await verify(u?.password_hash ?? (await dummy), password.slice(0, 200));
  if (!u || !ok) return false;
  if (u.totp_secret && !checkCode(open(u.totp_secret), otp)) return false;
  const token = randomBytes(32).toString('base64url');
  await pool.query('SELECT auth_start($1,$2)', [u.id, sha(token)]);
  (await cookies()).set('session', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 604800 });
  return true;
}
export async function requireUser() {
  const t = (await cookies()).get('session')?.value;
  const u = t && (await pool.query('SELECT * FROM auth_session($1)', [sha(t)])).rows[0];
  if (!u) redirect('/login');
  return u as { user_id: string; landlord_id: string | null; role: string; email: string };
}
export async function signOut() {
  const jar = await cookies();
  const t = jar.get('session')?.value;
  if (t) await pool.query('SELECT auth_end($1)', [sha(t)]);
  jar.delete('session');
}

const token = async () => sha((await cookies()).get('session')?.value ?? '');
export async function account() {
  return (await pool.query('SELECT * FROM account_get($1)', [await token()])).rows[0] as { password_hash: string; totp_secret: string | null };
}
async function passwordOk(password: string) {
  const u = await requireUser();
  if (Number((await pool.query('SELECT auth_attempt($1) n', [u.email])).rows[0].n) > 10) return false;
  return verify((await account()).password_hash, password.slice(0, 200));
}
export async function changePassword(current: string, next: string) {
  if (next.length < 12 || next.length > 200 || !(await passwordOk(current))) return false;
  await pool.query('SELECT account_password($1,$2)', [await token(), await hash(next, { memoryCost: 19456, timeCost: 2, parallelism: 1 })]);
  return true;
}
export async function enableTotp(password: string, sealed: string, otp: string) {
  if (!(await passwordOk(password)) || !checkCode(open(sealed), otp)) return false;
  await pool.query('SELECT account_totp($1,$2)', [await token(), seal(open(sealed))]);
  return true;
}
export async function disableTotp(password: string) {
  if (!(await passwordOk(password))) return false;
  await pool.query('SELECT account_totp($1,NULL)', [await token()]);
  return true;
}

const argon = (p: string) => hash(p, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
export async function register(v: string[], password: string) {
  const email = v[2].toLowerCase();
  if (password.length < 12 || password.length > 200 || !v[0] || !/^\S+@\S+\.\S+$/.test(email)) return false;
  if (Number((await pool.query('SELECT auth_attempt($1) n', [email])).rows[0].n) > 5) return false;
  v[2] = email;
  try { await pool.query('SELECT register_landlord($1,$2,$3,$4,$5,$6,$7,$8)', [...v, await argon(password)]); return true; } catch { return false; }
}
export async function addStaff(email: string, password: string, role: string) {
  await requireUser();
  if (password.length < 12) return false;
  try { await pool.query('SELECT add_staff($1,$2,$3,$4)', [await token(), email.trim().toLowerCase(), await argon(password), role]); return true; } catch { return false; }
}

export async function inviteTenant(tenantId: string, password: string) {
  await requireUser();
  if (password.length < 12 || password.length > 200) return false;
  try { await pool.query('SELECT invite_tenant($1,$2,$3)', [await token(), tenantId, await argon(password)]); return true; } catch { return false; }
}
export async function myLeases() { await requireUser(); return (await pool.query('SELECT * FROM tenant_leases($1)', [await token()])).rows; }
export async function signLease(id: string, name: string) {
  await requireUser();
  return !!(await pool.query('SELECT tenant_sign($1,$2,$3) ok', [await token(), id, name.trim().slice(0, 100)])).rows[0].ok;
}
