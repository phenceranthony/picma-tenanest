import { redirect } from 'next/navigation';
import Shell from '@/components/Shell';
import { inviteTenant } from '@/lib/auth';
import { asLandlord } from '@/lib/db';
import { change, landlordUser, NAV, text } from '@/lib/workspace';
import { open, ready, seal } from '@/lib/totp';

const P = '/app/tenants';
const F = [['name', 'Full name'], ['email', 'Email'], ['phone', 'Phone'], ['id_number', 'National ID or passport'], ['emergency', 'Emergency contact'], ['screening', 'Screening notes']];

async function save(f: FormData) {
  'use server';
  const u = await landlordUser(true), id = text(f, 'id');
  const v = F.map(([k]) => (k === 'id_number' && text(f, k) && ready() ? seal(text(f, k)) : k === 'id_number' ? '' : text(f, k)));
  if (!v[0]) redirect(`${P}?failed=1`);
  const cols = F.map(([k]) => k);
  await change(P, `${id ? 'updated' : 'added'} tenant: ${v[0]}`, [id
    ? [`UPDATE tenants SET ${cols.map((c, i) => `${c}=$${i + 1}`)}, status=$7 WHERE id=$8`, [...v, text(f, 'status'), id]]
    : [`INSERT INTO tenants(${cols},landlord_id) VALUES($1,$2,$3,$4,$5,$6,$7)`, [...v, u.landlord_id]]]);
}
async function person(f: FormData) {
  'use server';
  const u = await landlordUser(true);
  await change(P, `added ${text(f, 'kind')}: ${text(f, 'name')}`, [['INSERT INTO tenant_people(landlord_id,tenant_id,kind,name,phone) VALUES($1,$2,$3,$4,$5)', [u.landlord_id, text(f, 'tenant'), text(f, 'kind'), text(f, 'name'), text(f, 'phone')]]]);
}
async function invite(f: FormData) {
  'use server';
  await landlordUser(true);
  redirect(`${P}?${(await inviteTenant(text(f, 'tenant'), text(f, 'password'))) ? 'saved' : 'failed'}=1`);
}
async function importCsv(f: FormData) {
  'use server';
  const u = await landlordUser(true);
  const rows = text(f, 'csv').split('\n').map((l) => l.split(',').map((c) => c.trim())).filter((r) => r[0] && r[0].toLowerCase() !== 'name').slice(0, 200);
  await change(P, `imported ${rows.length} tenants`, rows.map((r) => ['INSERT INTO tenants(landlord_id,name,email,phone) VALUES($1,$2,$3,$4)', [u.landlord_id, r[0], r[1] ?? '', r[2] ?? '']]));
}

export default async function Tenants({ searchParams }: { searchParams: Promise<{ saved?: string; failed?: string; q?: string }> }) {
  const u = await landlordUser(), q = await searchParams, write = ['landlord', 'manager', 'leasing'].includes(u.role);
  const d = await asLandlord(u.landlord_id, async (db) => ({
    tenants: (await db.query('SELECT * FROM tenants WHERE name ILIKE $1 ORDER BY name LIMIT 200', [`%${q.q ?? ''}%`])).rows,
    people: (await db.query('SELECT * FROM tenant_people ORDER BY name')).rows,
  }));
  const idText = (s: string) => { try { return s && ready() ? open(s) : ''; } catch { return ''; } };
  const fields = (t: Record<string, string>) => F.map(([k, l]) => (
    <label key={k}>{l}<input name={k} type={k === 'email' ? 'email' : 'text'} required={k === 'name'} defaultValue={k === 'id_number' ? (write ? idText(t[k]) : '') : (t[k] ?? '')} /></label>));
  return (
    <Shell nav={NAV} active={P} user={u.email} search={P}>
      <h1>Tenants and applications</h1>
      {q.saved && <p role="status">Saved.</p>}
      {q.failed && <p role="alert">Not saved. To invite, the tenant must be approved, have an unused email and a password of 12 or more characters.</p>}
      {d.tenants.length === 0 && <p>No tenants yet.</p>}
      {d.tenants.map((t) => <details className="card" key={t.id}><summary>{t.name} ({t.status}){t.user_id ? ', has portal access' : ''}</summary>
        <ul>{d.people.filter((p) => p.tenant_id === t.id).map((p) => <li key={p.id}>{p.kind}: {p.name} {p.phone}</li>)}</ul>
        {write && <>
          <form className="row" action={save}><input type="hidden" name="id" value={t.id} />{fields(t)}
            <label>Status<select name="status" defaultValue={t.status}>{['applicant', 'approved', 'rejected', 'former'].map((s) => <option key={s}>{s}</option>)}</select></label><button>Save</button></form>
          <form className="row" action={person}><input type="hidden" name="tenant" value={t.id} /><label>Add<select name="kind"><option>joint tenant</option><option>guarantor</option><option>occupant</option></select></label>
            <label>Name<input name="name" required /></label><label>Phone<input name="phone" /></label><button>Add person</button></form>
          {t.status === 'approved' && !t.user_id && <form className="row" action={invite}><input type="hidden" name="tenant" value={t.id} />
            <label>Temporary portal password<input name="password" type="password" minLength={12} required /></label><button>Give portal access</button></form>}
        </>}
      </details>)}
      {write && <>
        <div className="card"><h2>New application</h2><form className="row" action={save}>{fields({})}<button>Add</button></form></div>
        <details className="card"><summary>Import many (from Excel)</summary><form action={importCsv}>
          <label>One tenant per line: name,email,phone<textarea name="csv" rows={5} required /></label><button>Import</button></form></details>
      </>}
    </Shell>
  );
}
