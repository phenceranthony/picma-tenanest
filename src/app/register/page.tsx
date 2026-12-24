import { redirect } from 'next/navigation';
import { register } from '@/lib/auth';

const F = [['name', 'Landlord or company name'], ['contact', 'Contact person'], ['email', 'Email'], ['phone', 'Phone number'], ['country', 'Country code (for example UG)'], ['currency', 'Preferred currency'], ['address', 'Business address (optional)']];

export default async function Register({ searchParams }: { searchParams: Promise<{ done?: string; failed?: string }> }) {
  const q = await searchParams;
  async function go(f: FormData) {
    'use server';
    const v = F.map(([k]) => String(f.get(k) ?? '').trim().slice(0, 200));
    redirect((await register(v, String(f.get('password')))) ? '/register?done=1' : '/register?failed=1');
  }
  if (q.done) return <main><h1>Registration received</h1><p>You can sign in once your account is active. New accounts may need approval first.</p><a className="cta" href="/login">Sign in</a></main>;
  return (
    <main>
      <img className="logo" src="/logo.png" alt="PICMA TenaNest" />
      <h1>Register as a landlord</h1>
      {q.failed && <p role="alert">Not registered. Check the details, use a password of 12 or more characters, or sign in if you already have an account.</p>}
      <form action={go}>
        {F.map(([k, l]) => <label key={k}>{l}<input name={k} type={k === 'email' ? 'email' : 'text'} required={k !== 'address'} defaultValue={k === 'country' ? 'UG' : k === 'currency' ? 'UGX' : ''} /></label>)}
        <label>Password<input name="password" type="password" minLength={12} autoComplete="new-password" required /></label>
        <button>Register</button>
      </form>
    </main>
  );
}
