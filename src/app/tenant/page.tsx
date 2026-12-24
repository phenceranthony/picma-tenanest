import { redirect } from 'next/navigation';
import Link from 'next/link';
import { myLeases, requireUser, signLease, signOut } from '@/lib/auth';

export default async function Tenant({ searchParams }: { searchParams: Promise<{ saved?: string; failed?: string }> }) {
  const u = await requireUser();
  if (u.role !== 'tenant') redirect('/app');
  const list = await myLeases(), q = await searchParams;
  async function sign(f: FormData) { 'use server'; redirect(`/tenant?${f.get('agree') && (await signLease(String(f.get('id')), String(f.get('name')))) ? 'saved' : 'failed'}=1`); }
  async function logout() { 'use server'; await signOut(); redirect('/login'); }
  return (
    <main className="wide">
      <h1>My home</h1>
      {q.saved && <p role="status">Lease signed.</p>}{q.failed && <p role="alert">Not signed. Type your full name and tick the box.</p>}
      {list.length === 0 && <p>Your landlord has not sent a lease yet.</p>}
      {list.map((l) => <div className="card" key={l.id}>
        <h2>Unit {l.unit} ({l.status})</h2>
        <p>Rent {l.currency} {Number(l.rent).toLocaleString('en-UG')} a month. Deposit {l.currency} {Number(l.deposit).toLocaleString('en-UG')}.</p>
        <p className="pre">{l.body}</p>
        {l.status === 'sent' ? <form action={sign}><input type="hidden" name="id" value={l.id} /><label>Type your full name to sign<input name="name" required /></label>
          <label><input type="checkbox" name="agree" required />I have read this lease and agree to it</label><button>Sign lease</button></form>
          : l.signed_name && <p>Signed by {l.signed_name} on {l.signed_at.toISOString().slice(0, 10)}</p>}
      </div>)}
      <p><Link href="/account">My account</Link></p>
      <form action={logout}><button>Sign out</button></form>
    </main>
  );
}
