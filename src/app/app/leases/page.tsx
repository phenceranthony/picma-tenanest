import Shell from '@/components/Shell';
import { asLandlord } from '@/lib/db';
import { change, landlordUser, NAV, text } from '@/lib/workspace';

const P = '/app/leases';
const DEFAULT = 'This lease is between {landlord} and {tenant} for unit {unit}, from {start} to {end}. Rent is {rent} per month and the deposit is {deposit}. The tenant agrees to pay on time and keep the unit in good condition.';
const fill = 'replace(replace(replace(replace(replace(replace(replace($6,\'{landlord}\',l.name),\'{tenant}\',t.name),\'{unit}\',u.number),\'{start}\',$3::text),\'{end}\',coalesce(nullif($7,\'\'),\'further notice\')),\'{rent}\',u.currency||\' \'||$4::text),\'{deposit}\',u.currency||\' \'||$5::text)';

async function create(f: FormData) {
  'use server';
  const u = await landlordUser(true);
  const [unit, tenant, start, end] = ['unit', 'tenant', 'starts', 'ends'].map((k) => text(f, k));
  await change(P, 'drafted a lease', [[`INSERT INTO leases(landlord_id,unit_id,tenant_id,starts,ends,rent,deposit,body)
    SELECT l.id,u.id,t.id,$3::date,nullif($7,'')::date,$4::numeric,$5::numeric,${fill} FROM units u, tenants t, landlords l
    WHERE u.id=$1 AND t.id=$2 AND t.status='approved' AND (nullif($7,'') IS NULL OR $7::date>$3::date)`,
    [unit, tenant, start, text(f, 'rent') || '0', text(f, 'deposit') || '0', text(f, 'body') || DEFAULT, end]]]);
}
async function step(f: FormData) {
  'use server';
  await landlordUser(true);
  const id = text(f, 'id'), to = text(f, 'to');
  const unit = (s: string): [string, unknown[]] => [`UPDATE units SET status='${s}' WHERE id=(SELECT unit_id FROM leases WHERE id=$1)`, [id]];
  if (to === 'send') await change(P, 'sent a lease for signing', [["UPDATE leases SET status='sent' WHERE id=$1 AND status='draft'", [id]]]);
  if (to === 'activate') await change(P, 'started a lease (move-in)', [["UPDATE leases SET status='active' WHERE id=$1 AND status='signed'", [id]], unit('occupied')]);
  if (to === 'paper') await change(P, 'recorded a paper-signed lease', [["UPDATE leases SET status='signed', signed_name='Signed on paper', signed_at=now() WHERE id=$1 AND status IN ('draft','sent')", [id]]]);
  if (to === 'renew') await change(P, `renewed a lease to ${text(f, 'ends')}`, [["UPDATE leases SET ends=$2 WHERE id=$1 AND status='active' AND $2::date>coalesce(ends,starts)", [id, text(f, 'ends')]]]);
  if (to === 'end') await change(P, `ended a lease: ${text(f, 'reason')}`, [["UPDATE leases SET status='ended', ends=current_date, end_reason=$2 WHERE id=$1 AND status='active'", [id, text(f, 'reason')]], unit('vacant')]);
}
async function inspect(f: FormData) {
  'use server';
  const u = await landlordUser(true);
  await change(P, `recorded a ${text(f, 'kind')} inspection`, [['INSERT INTO inspections(landlord_id,lease_id,kind,done,notes) VALUES($1,$2,$3,$4,$5)', [u.landlord_id, text(f, 'id'), text(f, 'kind'), text(f, 'done'), text(f, 'notes')]]]);
}
async function template(f: FormData) {
  'use server';
  const u = await landlordUser(true);
  await change(P, `saved lease template: ${text(f, 'name')}`, [['INSERT INTO lease_templates(landlord_id,name,body) VALUES($1,$2,$3)', [u.landlord_id, text(f, 'name'), text(f, 'body')]]]);
}

export default async function Leases({ searchParams }: { searchParams: Promise<{ saved?: string; failed?: string; t?: string }> }) {
  const u = await landlordUser(), q = await searchParams, write = ['landlord', 'manager', 'leasing'].includes(u.role);
  const d = await asLandlord(u.landlord_id, async (db) => {
    const all = async (s: string) => (await db.query(s)).rows;
    return {
      leases: await all(`SELECT l.*, l.starts::text s, l.ends::text e, t.name tenant, u.number unit, u.currency, (l.status='active' AND l.ends <= current_date+60) expiring
        FROM leases l JOIN tenants t ON t.id=l.tenant_id JOIN units u ON u.id=l.unit_id ORDER BY l.starts DESC LIMIT 200`),
      units: await all("SELECT id, number FROM units WHERE NOT archived AND status IN ('vacant','reserved') ORDER BY number"),
      tenants: await all("SELECT id, name FROM tenants WHERE status='approved' ORDER BY name"),
      templates: await all('SELECT id, name, body FROM lease_templates ORDER BY name'),
      checks: await all('SELECT id, lease_id, kind, done::text, notes FROM inspections ORDER BY done'),
    };
  });
  const btn = (id: string, to: string, label: string) => <form action={step}><input type="hidden" name="id" value={id} /><input type="hidden" name="to" value={to} /><button>{label}</button></form>;
  const chosen = d.templates.find((t) => t.id === q.t);
  return (
    <Shell nav={NAV} active={P} user={u.email}>
      <h1>Leases</h1>
      {q.saved && <p role="status">Saved.</p>}
      {q.failed && <p role="alert">Not saved. Check the dates and amounts, and that the unit has no other active lease.</p>}
      {d.leases.some((l) => l.expiring) && <p className="card" role="alert"><strong>Expiring within 60 days:</strong> {d.leases.filter((l) => l.expiring).map((l) => `${l.unit} (${l.tenant}, ${l.e})`).join('; ')}</p>}
      {d.leases.length === 0 && <p>No leases yet. Approve a tenant and add a vacant unit first.</p>}
      {d.leases.map((l) => <details className="card" key={l.id}><summary>Unit {l.unit}: {l.tenant} ({l.status})</summary>
        <p>{l.s} to {l.e ?? 'further notice'}. Rent {l.currency} {Number(l.rent).toLocaleString('en-UG')}, deposit {l.currency} {Number(l.deposit).toLocaleString('en-UG')}.</p>
        <p className="pre">{l.body}</p>
        {l.signed_name && <p>Signed: {l.signed_name}, {l.signed_at.toISOString().slice(0, 10)}</p>}
        <ul>{d.checks.filter((c) => c.lease_id === l.id).map((c) => <li key={c.id}>{c.kind} {c.done}: {c.notes}</li>)}</ul>
        {write && <>
          {l.status === 'draft' && btn(l.id, 'send', 'Send to tenant to sign')}
          {['draft', 'sent'].includes(l.status) && btn(l.id, 'paper', 'Signed on paper')}
          {l.status === 'signed' && btn(l.id, 'activate', 'Start lease (move in)')}
          {l.status === 'active' && <>
            <form className="row" action={step}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="to" value="renew" /><label>New end date<input type="date" name="ends" required /></label><button>Renew</button></form>
            <form className="row" action={step}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="to" value="end" /><label>Reason for ending<input name="reason" required /></label><label><input type="checkbox" required />Yes, end it</label><button>Terminate</button></form>
          </>}
          <form className="row" action={inspect}><input type="hidden" name="id" value={l.id} /><label>Inspection<select name="kind"><option>move-in</option><option>move-out</option></select></label><label>Date<input type="date" name="done" required /></label><label>Condition notes<input name="notes" required /></label><button>Record</button></form>
        </>}
      </details>)}
      {write && <>
        <div className="card"><h2>New lease</h2>
          {d.templates.length > 0 && <p>Use template: {d.templates.map((t) => <a key={t.id} href={`${P}?t=${t.id}`}>{t.name} </a>)}</p>}
          <form action={create}><div className="row">
            <label>Unit<select name="unit" required><option value="">Choose…</option>{d.units.map((x) => <option key={x.id} value={x.id}>{x.number}</option>)}</select></label>
            <label>Approved tenant<select name="tenant" required><option value="">Choose…</option>{d.tenants.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label>Start<input type="date" name="starts" required /></label><label>End (optional)<input type="date" name="ends" /></label>
            <label>Monthly rent<input type="number" name="rent" min="0" required /></label><label>Deposit agreed<input type="number" name="deposit" min="0" /></label></div>
            <label>Lease wording<textarea key={q.t ?? ''} name="body" rows={6} defaultValue={chosen?.body ?? DEFAULT} /></label><button>Create draft</button></form></div>
        <details className="card"><summary>Save a lease template</summary><form action={template}><label>Name<input name="name" required /></label>
          <label>Wording. You can use {'{landlord} {tenant} {unit} {start} {end} {rent} {deposit}'}<textarea name="body" rows={6} defaultValue={DEFAULT} required /></label><button>Save template</button></form></details>
      </>}
    </Shell>
  );
}
