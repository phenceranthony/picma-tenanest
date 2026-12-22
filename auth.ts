import { createHash, randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { pool } from './db';

const sha = (t: string) => createHash('sha256').update(t).digest('hex');
const dummy = hash('unused-password');

export async function signIn(email: string, password: string) {
  const e = email.trim().toLowerCase().slice(0, 254);
  if (Number((await pool.query('SELECT auth_attempt($1) n', [e])).rows[0].n) > 10) return false;
  const u = (await pool.query('SELECT * FROM auth_user($1)', [e])).rows[0];
  const ok = await verify(u?.password_hash ?? (await dummy), password.slice(0, 200));
  if (!u || !ok) return false;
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
