import { redirect } from 'next/navigation';
import Link from 'next/link';
import { requireUser, signOut } from '@/lib/auth';
import { pool } from '@/lib/db';

export default async function App() {
  const u = await requireUser();
  const news = (await pool.query("SELECT id, message FROM announcements WHERE active='yes' ORDER BY id DESC")).rows;
  async function logout() { 'use server'; await signOut(); redirect('/login'); }
  return (
    <main>
      <img className="logo" src="/logo.png" alt="PICMA TenaNest" />
      <h1>Signed in</h1>
      <p>{u.email} ({u.role.replace('_', ' ')})</p>
      {news.map((n) => <p key={n.id}>{n.message}</p>)}
      {u.role === 'super_admin' && <p><Link href="/super-admin">Open Super Admin</Link></p>}
      <p><Link href="/account">My account</Link></p>
      <form action={logout}><button>Sign out</button></form>
    </main>
  );
}
