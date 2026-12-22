import { redirect } from 'next/navigation';
import Link from 'next/link';
import QRCode from 'qrcode';
import { account, changePassword, disableTotp, enableTotp, requireUser } from '@/lib/auth';
import { newSecret, ready, seal } from '@/lib/totp';

const done = (ok: boolean) => redirect(`/account?${ok ? 'saved' : 'failed'}=1`);
const get = (f: FormData, k: string) => String(f.get(k) ?? '');

export default async function Account({ searchParams }: { searchParams: Promise<{ saved?: string; failed?: string; setup?: string }> }) {
  const u = await requireUser();
  const q = await searchParams;
  const on = !!(await account()).totp_secret;
  const secret = !on && q.setup && ready() ? newSecret() : '';
  const qr = secret && await QRCode.toDataURL(`otpauth://totp/TenaNest:${encodeURIComponent(u.email)}?secret=${secret}&issuer=TenaNest`);
  const pw = <label>Current password<input name="password" type="password" autoComplete="current-password" required /></label>;
  async function password(f: FormData) { 'use server'; done(await changePassword(get(f, 'password'), get(f, 'next'))); }
  async function enable(f: FormData) { 'use server'; done(await enableTotp(get(f, 'password'), get(f, 'sealed'), get(f, 'otp'))); }
  async function disable(f: FormData) { 'use server'; done(await disableTotp(get(f, 'password'))); }
  return (
    <main>
      <p><Link href="/app">Back</Link></p>
      <h1>My account</h1>
      {q.saved && <p role="status">Saved.</p>}
      {q.failed && <p role="alert">Not saved. Check your password, the code, and use 12 or more characters for a new password.</p>}
      <h2>Change password</h2>
      <form action={password}>{pw}<label>New password<input name="next" type="password" autoComplete="new-password" minLength={12} required /></label><button>Change password</button></form>
      <h2>Two-factor login (optional)</h2>
      {on ? <form action={disable}><p>It is on.</p>{pw}<button>Turn off</button></form>
        : secret ? <form action={enable}>
          <p>Scan this with an authenticator app, or type in the key: <code>{secret}</code></p>
          <img src={qr} alt="QR code for your authenticator app" width={200} height={200} />
          <input type="hidden" name="sealed" value={seal(secret)} />{pw}
          <label>6-digit code<input name="otp" inputMode="numeric" required /></label><button>Turn on</button>
        </form>
        : <p>It is off. <Link href="/account?setup=1">Set it up</Link></p>}
    </main>
  );
}
