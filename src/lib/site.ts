import { asAdmin, pool } from './db';

export async function sections(page: string) {
  try { return (await pool.query('SELECT id, heading, body FROM pages WHERE page=$1 ORDER BY position, id', [page])).rows as { id: number; heading: string; body: string }[]; }
  catch { return []; }
}
export async function plans() {
  try { return await asAdmin(async (db) => (await db.query('SELECT id, name, price, currency, max_units FROM plans ORDER BY price')).rows); }
  catch { return []; }
}
/** A dated theme wins while today is inside its range; otherwise the one marked active. */
export async function themeCss() {
  try {
    const rows = (await pool.query('SELECT * FROM themes ORDER BY id')).rows;
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Kampala', month: '2-digit', day: '2-digit' }).format(new Date());
    const inRange = (a: string, b: string) => !!a && !!b && (a <= b ? today >= a && today <= b : today >= a || today <= b);
    const t = rows.find((r) => inRange(r.from_day, r.to_day)) ?? rows.find((r) => r.active === 'yes');
    if (!t) return '';
    const vars = ['sidebar', 'accent', 'gold', 'green'].filter((k) => /^#[0-9a-f]{6}$/i.test(t[k])).map((k) => `--${k}:${t[k]}`);
    return `html:root{${vars.join(';')}}`;
  } catch { return ''; }
}
