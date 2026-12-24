import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import Shell from '@/components/Shell';
import { put } from '@vercel/blob';
import { addStaff, requireUser, signOut } from '@/lib/auth';
import { asLandlord, pool } from '@/lib/db';

// [column, label, kind]: text, number, a list of choices, or the table it belongs to
type Field = [string, string, ('text' | 'number' | 'parent' | string[])?];
const S: Record<string, { parent?: string; title: string; fields: Field[] }> = {
  properties: { title: 'name', fields: [['name', 'Property name'], ['type', 'Type', ['Apartments', 'House', 'Commercial', 'Shops', 'Offices', 'Warehouse', 'Industrial', 'Mixed use', 'Estate']], ['description', 'Description'], ['country', 'Country'], ['address', 'Address'], ['location', 'Location'], ['ownership', 'Ownership information']] },
  buildings: { parent: 'properties', title: 'name', fields: [['property_id', 'Property', 'parent'], ['name', 'Building name'], ['reference', 'Reference'], ['floors', 'Floors', 'number'], ['description', 'Description']] },
  units: { parent: 'buildings', title: 'number', fields: [['building_id', 'Building', 'parent'], ['number', 'Unit number'], ['floor', 'Floor', 'number'], ['type', 'Unit type'], ['size', 'Size (m²)', 'number'], ['rent', 'Rent', 'number'], ['currency', 'Currency'], ['status', 'Status', ['vacant', 'occupied', 'reserved', 'maintenance', 'unavailable']], ['available', 'Available', ['yes', 'no']], ['description', 'Description']] },
};
const PAGES = ['properties', 'buildings', 'units', 'team', 'profile'];
const title = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

async function ctx(write = false) {
  const u = await requireUser();
  if (!u.landlord_id) redirect('/super-admin');
  if (u.role === 'tenant') redirect('/tenant');
  if (write && !['landlord', 'manager'].includes(u.role)) redirect('/app?denied=1');
  return { ...u, landlord_id: u.landlord_id };
}
const back = (s: string, ok: boolean) => redirect(`/app/${s}?${ok ? 'saved' : 'failed'}=1`);
const log = (db: { query: (q: string, v: unknown[]) => unknown }, u: { landlord_id: string; user_id: string }, a: string) =>
  db.query('INSERT INTO audit_log(landlord_id,user_id,action) VALUES($1,$2,$3)', [u.landlord_id, u.user_id, a]);

async function save(section: string, f: FormData) {
  'use server';
  const u = await ctx(true);
  if (!Object.hasOwn(S, section)) return;
  const id = String(f.get('id') ?? ''), archive = f.get('archive') === 'on';
  const set = S[section].fields.map(([c, , k]) => [c, String(f.get(c) ?? '').trim(), k] as const).filter(([, v, k]) => v !== '' || (!!id && (!k || k === 'text')));
  const cols = set.map(([c]) => c), vals: unknown[] = set.map(([, v]) => v);
  let ok = true;
  try {
    await asLandlord(u.landlord_id, async (db) => {
      if (archive) await db.query(`UPDATE ${section} SET archived=true WHERE id=$1`, [id]);
      else if (id) await db.query(`UPDATE ${section} SET ${cols.map((c, i) => `${c}=$${i + 1}`)} WHERE id=$${cols.length + 1}`, [...vals, id]);
      else await db.query(`INSERT INTO ${section}(landlord_id,${cols}) VALUES($1,${cols.map((_, i) => `$${i + 2}`)})`, [u.landlord_id, ...vals]);
      await log(db, u, `${archive ? 'archived' : id ? 'changed' : 'added'} ${section}: ${String(f.get(S[section].title))}`);
    });
  } catch { ok = false; }
  back(section, ok);
}

const TYPES: Record<string, number[]> = { 'image/jpeg': [0xff, 0xd8], 'image/png': [0x89, 0x50], 'image/webp': [0x52, 0x49], 'application/pdf': [0x25, 0x50] };
async function upload(section: string, id: string, f: FormData) {
  'use server';
  const u = await ctx(true), file = f.get('file') as File;
  let ok = false;
  try {
    const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    if (Object.hasOwn(S, section) && file.size > 0 && file.size <= 4e6 && TYPES[file.type]?.every((b, i) => head[i] === b)) {
      await asLandlord(u.landlord_id, async (db) => {
        if (!(await db.query(`SELECT 1 FROM ${section} WHERE id=$1`, [id])).rowCount) throw new Error('not yours');
        const blob = await put(`${u.landlord_id}/${crypto.randomUUID()}`, file, { access: 'private', contentType: file.type });
        await db.query('INSERT INTO documents(landlord_id,entity,entity_id,name,path,mime) VALUES($1,$2,$3,$4,$5,$6)', [u.landlord_id, section, id, file.name.slice(0, 150), blob.pathname, file.type]);
        await log(db, u, `uploaded ${file.name.slice(0, 150)}`);
      });
      ok = true;
    }
  } catch (e) { console.error('upload failed', e); }
  back(section, ok);
}

async function profile(f: FormData) {
  'use server';
  const u = await ctx(true);
  if (u.role !== 'landlord') return back('profile', false);
  await asLandlord(u.landlord_id, (db) => db.query('UPDATE landlords SET name=$1,contact_name=$2,phone=$3,address=$4,currency=$5 WHERE id=$6',
    [...['name', 'contact_name', 'phone', 'address', 'currency'].map((k) => String(f.get(k) ?? '').trim()), u.landlord_id]));
  back('profile', true);
}
async function staff(f: FormData) {
  'use server';
  await ctx(true);
  back('team', await addStaff(String(f.get('email')), String(f.get('password')), String(f.get('role'))));
}
async function logout() { 'use server'; await signOut(); redirect('/login'); }

export default async function Workspace({ params, searchParams }: { params: Promise<{ section?: string[] }>; searchParams: Promise<{ saved?: string; failed?: string; denied?: string; q?: string }> }) {
  const u = await ctx();
  const section = (await params).section?.[0] ?? '', q = await searchParams;
  if (section && !PAGES.includes(section)) notFound();
  const conf = Object.hasOwn(S, section) ? S[section] : null, canWrite = ['landlord', 'manager'].includes(u.role);
  const news = (await pool.query("SELECT id, message FROM announcements WHERE active='yes' ORDER BY id DESC")).rows;
  const data = await asLandlord(u.landlord_id, async (db) => {
    const all = async (sql: string, v: unknown[] = []) => (await db.query(sql, v)).rows;
    if (conf) return {
      rows: await all(`SELECT * FROM ${section} WHERE NOT archived AND ${conf.title} ILIKE $1 ORDER BY ${conf.title} LIMIT 200`, [`%${q.q ?? ''}%`]),
      parents: conf.parent ? await all(`SELECT id, name FROM ${conf.parent} WHERE NOT archived ORDER BY name`) : [],
      docs: await all('SELECT id, entity_id, name FROM documents WHERE entity=$1 ORDER BY at', [section]),
    };
    if (section === 'team') return { rows: await all('SELECT id, email, role FROM users ORDER BY email') };
    if (section === 'profile') return { rows: await all('SELECT name, contact_name, phone, address, currency FROM landlords') };
    return {
      rows: await all(`SELECT (SELECT count(*) FROM properties WHERE NOT archived)::int "Properties", (SELECT count(*) FROM buildings WHERE NOT archived)::int "Buildings",
        count(*)::int "Units", count(*) FILTER (WHERE status='occupied')::int "Occupied", count(*) FILTER (WHERE status='vacant')::int "Vacant",
        coalesce(round(100.0*count(*) FILTER (WHERE status='occupied')/nullif(count(*),0)),0)||'%' "Occupancy" FROM units WHERE NOT archived`),
      docs: await all('SELECT id, at, action FROM audit_log ORDER BY id DESC LIMIT 8'),
      parents: await all(`SELECT p.id, p.name, count(u.id)::int units, count(u.id) FILTER (WHERE u.status='occupied')::int occupied FROM properties p
        LEFT JOIN buildings b ON b.property_id=p.id AND NOT b.archived LEFT JOIN units u ON u.building_id=b.id AND NOT u.archived WHERE NOT p.archived GROUP BY p.id, p.name ORDER BY units DESC LIMIT 6`),
    };
  });
  const fields = (row: Record<string, unknown>) => conf!.fields.map(([c, label, k]) => (
    <label key={c}>{label}
      {Array.isArray(k) ? <select name={c} defaultValue={String(row[c] ?? k[0])}>{k.map((o) => <option key={o}>{o}</option>)}</select>
        : k === 'parent' ? <select name={c} defaultValue={String(row[c] ?? '')} required><option value="">Choose…</option>{data.parents!.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        : <input name={c} type={k === 'number' ? 'number' : 'text'} step="any" min={k === 'number' && c !== 'floor' ? 0 : undefined} defaultValue={String(row[c] ?? '')} required={c === conf!.title} />}
    </label>
  ));
  return (
    <Shell active={section ? `/app/${section}` : '/app'} user={u.email} search="/app/units" cta={canWrite ? ['/app/properties', 'Add Property'] : undefined}
      nav={[['/app', 'Dashboard'], ...PAGES.map((p): [string, string] => [`/app/${p}`, title(p)]), ['/account', 'My account']]}>
      {section && <h1>{title(section)}</h1>}
      {q.saved && <p role="status">Saved.</p>}
      {q.failed && <p role="alert">Not saved. Check the values. Files must be JPG, PNG, WEBP or PDF up to 4 MB.</p>}
      {q.denied && <p role="alert">Your role can view but not change records.</p>}
      {!section && <>
        <div className="hero">
          <div><h1>Welcome back</h1><p>Overview of your property portfolio</p><p>{new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeZone: 'Africa/Kampala' }).format(new Date())}</p></div>
          {canWrite && <Link className="btn-light" href="/app/units">+ Add New Unit</Link>}
        </div>
        {news.map((n) => <p className="card" key={n.id}><strong>Notice:</strong> {n.message}</p>)}
        <div className="stats">{Object.entries(data.rows[0]).map(([k, v]) => <div className="card" key={k}><span>{k}</span><strong>{String(v)}</strong>
          {k === 'Occupancy' && <i className="donut" style={{ ['--v' as string]: String(v) }} />}</div>)}</div>
        <div className="split">
          <div className="card"><h2>Property portfolio</h2>
            {data.parents!.length === 0 && <p>Add your first property to see it here.</p>}
            {data.parents!.map((p) => <p key={p.id}><strong>{p.name}</strong> {p.occupied} of {p.units} units occupied<progress max={p.units || 1} value={p.occupied} /></p>)}
          </div>
          <div className="card"><h2>Recent activity</h2>
            {data.docs!.length === 0 ? <p>Nothing yet.</p> : <ul className="timeline">{data.docs!.map((a) => <li key={a.id}>{a.action}<small>{a.at.toISOString().slice(0, 10)}</small></li>)}</ul>}
          </div>
        </div>
      </>}
      {conf && <>
        <form className="row"><label>Search<input name="q" defaultValue={q.q} /></label><button>Search</button></form>
        {data.rows.length === 0 && <p>No records yet.</p>}
        {data.rows.map((r) => <details key={r.id}><summary>{r[conf.title]}{r.status ? ` (${r.status})` : ''}</summary>
          <form className="row" action={save.bind(null, section)}><input type="hidden" name="id" value={r.id} />{fields(r)}{canWrite && <button>Save</button>}</form>
          <ul>{data.docs!.filter((d) => d.entity_id === r.id).map((d) => <li key={d.id}><a href={`/files/${d.id}`}>{d.name}</a></li>)}</ul>
          {canWrite && <>
            <form className="row" action={upload.bind(null, section, r.id)}><label>Photo or document<input type="file" name="file" accept=".jpg,.jpeg,.png,.webp,.pdf" required /></label><button>Upload</button></form>
            <form className="row" action={save.bind(null, section)}><input type="hidden" name="id" value={r.id} /><input type="hidden" name={conf.title} value={r[conf.title]} /><label><input type="checkbox" name="archive" required />Yes, archive this record</label><button>Archive</button></form>
          </>}
        </details>)}
        {canWrite && <><h2>Add new</h2><form className="row" action={save.bind(null, section)}>{fields({})}<button>Add</button></form></>}
      </>}
      {section === 'team' && <>
        <ul>{data.rows.map((r) => <li key={r.id}>{r.email} ({r.role})</li>)}</ul>
        {u.role === 'landlord' && <form className="row" action={staff}><label>Email<input name="email" type="email" required /></label><label>Temporary password<input name="password" type="password" minLength={12} required /></label>
          <label>Role<select name="role">{['manager', 'caretaker', 'accountant', 'security', 'technician', 'leasing'].map((r) => <option key={r}>{r}</option>)}</select></label><button>Add user</button></form>}
      </>}
      {section === 'profile' && <form className="row" action={profile}>{Object.entries(data.rows[0]).map(([k, v]) => <label key={k}>{title(k.replace('_', ' '))}<input name={k} defaultValue={String(v)} /></label>)}{u.role === 'landlord' && <button>Save</button>}</form>}
      <form action={logout}><button>Sign out</button></form>
    </Shell>
  );
}
