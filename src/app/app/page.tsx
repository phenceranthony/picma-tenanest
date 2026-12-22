import { redirect } from 'next/navigation';
import { requireUser, signOut } from '@/lib/auth';

export default async function App() {
  const u = await requireUser();
  async function logout() { 'use server'; await signOut(); redirect('/login'); }
  return (
    <main>
      <img className="logo" src="/logo.png" alt="PICMA TenaNest" />
      <h1>Signed in</h1>
      <p>{u.email} ({u.role.replace('_', ' ')})</p>
      <form action={logout}><button>Sign out</button></form>
    </main>
  );
}
