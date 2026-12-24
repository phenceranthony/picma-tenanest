import { notFound, redirect } from 'next/navigation';
import { put } from '@vercel/blob';
import Shell from '@/components/Shell';
import { requireUser } from '@/lib/auth';
import { asAdmin } from '@/lib/db';

// editable columns per section; a list means a drop-down
const S: Record<string, Record<string, string[] | null>> = {
  landlords: { name: null, country: null, currency: null, status: ['pending', 'active', 'suspended'], plan: null },
  plans: { name: null, price: null, currency: null, max_units: null },
  countries: { code: null, name: null, currency: null, language: null, timezone: null, date_format: null, capabilities: null },
  features: { key: null, label: null, state: ['Available', 'Limited', 'Manual', 'Optional', 'Unavailable', 'Coming soon'], position: null, plans: null, countries: null },
  custom_fields: { entity: ['property', 'building', 'unit', 'tenant'], label: null, field_type: ['text', 'number', 'date', 'yes/no'] },
  announcements: { message: null, active: ['yes', 'no'] },
  settings: { name: null, value: null },
  pages: { page: ['home', 'about', 'features', 'pricing', 'countries', 'contact', 'privacy', 'terms'], position: null, heading: null, body: null },
  themes: { name: null, sidebar: null, accent: null, gold: null, green: null, from_day: null, to_day: null, active: ['yes', 'no'] },
};
const title = (s: string) => s.replace('_', ' ').replace(/^./, (c) => c.toUpperCase());

async function requireAdmin() {
  const u = await requireUser();
  if (u.role !== 'super_admin') redirect('/app');
  return u;
}

async function save(section: string, f: FormData) {
  'use server';
  const u = await requireAdmin();
  if (!Object.hasOwn(S, section)) return;
  const cols = Object.keys(S[section]), vals = cols.map((c) => String(f.get(c) ?? '').trim());
  const id = f.get('id');
  let ok = true;
  try {
    await asAdmin(async (db) => {
      if (id) await db.query(`UPDATE ${section} SET ${cols.map((c, i) => `${c}=$${i + 1}`)} WHERE id=$${cols.length + 1}`, [...vals, id]);
      else {
        const used = cols.filter((_, i) => vals[i] !== ''); // blanks take the database default
        await db.query(`INSERT INTO ${section}(${used}) VALUES(${used.map((_, i) => `$${i + 1}`)})`, vals.filter(Boolean));
      }
      await db.query('INSERT INTO audit_log(user_id,action) VALUES($1,$2)', [u.user_id, `${id ? 'changed' : 'added'} ${section}: ${vals[0]}`]);
    });
  } catch { ok = false; }
  redirect(`/super-admin/${section}?${ok ? 'saved' : 'failed'}=1`);
}

async function image(f: FormData) {
  'use server';
  const u = await requireAdmin();
  const file = f.get('file') as File, slot = f.get('slot') === 'banner' ? 'banner' : 'tower';
  const ok = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size > 0 && file.size <= 4e6;
  if (ok) {
    const b = await put(`site/${slot}-${crypto.randomUUID()}`, file, { access: 'private', contentType: file.type });
    await asAdmin(async (db) => {
      await db.query('INSERT INTO media(slot,path,mime) VALUES($1,$2,$3) ON CONFLICT (slot) DO UPDATE SET path=$2, mime=$3', [slot, b.pathname, file.type]);
      await db.query('INSERT INTO audit_log(user_id,action) VALUES($1,$2)', [u.user_id, `changed ${slot} image`]);
    });
  }
  redirect(`/super-admin/images?${ok ? 'saved' : 'failed'}=1`);
}

export default async function Admin({ params, searchParams }: {
  params: Promise<{ section?: string[] }>; searchParams: Promise<{ saved?: string; failed?: string }> }) {
  const me = await requireAdmin();
  const section = (await params).section?.[0] ?? '';
  const q = await searchParams;
  if (section && !['audit', 'images'].includes(section) && !Object.hasOwn(S, section)) notFound();
  const rows = await asAdmin(async (db) => (await db.query(
    !section ? `SELECT (SELECT count(*) FROM landlords) "Landlords", (SELECT count(*) FROM landlords WHERE status='active') "Active landlords",
      (SELECT count(*) FROM properties) "Properties", (SELECT count(*) FROM buildings) "Buildings", (SELECT count(*) FROM units) "Units",
      (SELECT count(id) FROM users) "Users", (SELECT count(*) FROM landlords WHERE plan<>'free') "Paid subscriptions", 'Database online' "System"`
      : section === 'images' ? 'SELECT slot FROM media'
      : section === 'audit' ? 'SELECT at, action FROM audit_log ORDER BY id DESC LIMIT 100'
      : `SELECT * FROM ${section} ORDER BY id LIMIT 200`)).rows);
  const fields = (row: Record<string, unknown>) => Object.entries(S[section]).map(([c, options]) => (
    <label key={c}>{title(c)}
      {options
        ? <select name={c} defaultValue={String(row[c] ?? options[0])}>{options.map((o) => <option key={o}>{o}</option>)}</select>
        : c === 'body' || c === 'capabilities' ? <textarea name={c} rows={3} defaultValue={String(row[c] ?? '')} />
        : <input name={c} defaultValue={String(row[c] ?? '')} placeholder={c.endsWith('_day') ? 'MM-DD' : undefined} />}
    </label>
  ));
  return (
    <Shell active={section ? `/super-admin/${section}` : '/super-admin'} user={me.email}
      nav={[['/super-admin', 'Dashboard'], ...[...Object.keys(S), 'images', 'audit'].map((x): [string, string] => [`/super-admin/${x}`, title(x)]), ['/account', 'My account']]}>
      <h1>{title(section || 'dashboard')}</h1>
      {q.saved && <p role="status">Saved.</p>}
      {q.failed && <p role="alert">Not saved. Check for empty, duplicate or wrongly typed values.</p>}
      {!section && <div className="stats">{Object.entries(rows[0]).map(([k, v]) => <div className="card" key={k}><span>{k}</span><strong>{String(v)}</strong></div>)}</div>}
      {section === 'images' && ['tower', 'banner'].map((slot) => <form className="card" key={slot} action={image}>
        <h2>{slot === 'tower' ? 'Website tower image' : 'Dashboard banner image'}</h2><img className="preview" src={`/media/${slot}`} alt={`Current ${slot}`} />
        <input type="hidden" name="slot" value={slot} /><input type="file" name="file" accept=".jpg,.jpeg,.png,.webp" required /><button>Replace image</button></form>)}
      {section === 'audit' && <ul>{rows.map((r, i) => <li key={i}>{r.at.toISOString().slice(0, 16).replace('T', ' ')} UTC: {r.action}</li>)}</ul>}
      {section && !['audit', 'images'].includes(section) && <>
        {rows.map((r) => <form className="row" key={r.id} action={save.bind(null, section)}><input type="hidden" name="id" value={r.id} />{fields(r)}<button>Save</button></form>)}
        <h2>Add new</h2>
        <form className="row" action={save.bind(null, section)}>{fields({})}<button>Add</button></form>
      </>}
    </Shell>
  );
}
