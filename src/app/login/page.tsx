import { redirect } from 'next/navigation';
import { signIn } from '@/lib/auth';

export default async function Login({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  const { failed } = await searchParams;
  async function login(f: FormData) {
    'use server';
    redirect((await signIn(String(f.get('email')), String(f.get('password')), String(f.get('otp') ?? ''))) ? '/app' : '/login?failed=1');
  }
  return (
    <main>
      <img className="logo" src="/logo.png" alt="PICMA TenaNest" />
      <h1>Sign in</h1>
      {failed && <p role="alert">Sign-in failed. Check your details, or wait 15 minutes after many tries.</p>}
      <form action={login}>
        <label>Email<input name="email" type="email" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <label>Authenticator code (only if you turned it on)<input name="otp" inputMode="numeric" autoComplete="one-time-code" /></label>
        <button>Sign in</button>
      </form>
    </main>
  );
}
