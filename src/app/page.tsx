import Link from 'next/link';
import Tower from '@/components/Tower';
import { asAdmin } from '@/lib/db';

export const dynamic = 'force-dynamic';

async function plans() {
  try {
    return await asAdmin(async (db) => (await db.query('SELECT id, name, price, currency, max_units FROM plans ORDER BY price')).rows);
  } catch { return []; }
}

export default async function Home() {
  const list = await plans();
  return (
    <Tower>
      <section id="exterior"><div className="panel">
        <img className="logo" src="/logo.png" alt="PICMA TenaNest" />
        <h1>Your property. Your rules. One nest.</h1>
        <p>Take control of your entire property business. Manage buildings, tenants, payments, maintenance and everything in between from one intelligent platform.</p>
        <a className="cta" href="#lobby">Enter the building</a>
      </div></section>
      <section id="lobby"><div className="panel">
        <h2>The front desk for your whole portfolio</h2>
        <p>Secure sign-in, with two-factor login if you want it. Each landlord’s records are kept separate.</p>
        <p>Coming soon: tenant portal, visitor passes and notices.</p>
      </div></section>
      <section id="residence"><div className="panel">
        <h2>Every unit, floor by floor</h2>
        <p>Coming soon: properties, buildings and units, leases, rent and utility billing, repairs, and floor plans you can click.</p>
      </div></section>
      <section id="penthouse"><div className="panel">
        <h2>Choose your plan</h2>
        {list.length === 0 && <p>Plans are being prepared.</p>}
        <div className="plans">{list.map((p) => (
          <label key={p.id}>
            <input type="radio" name="plan" defaultChecked={p === list[0]} />
            <strong>{p.name}</strong>
            <span>{Number(p.price) ? `${p.currency} ${Number(p.price).toLocaleString('en-UG')}` : 'Free'}</span>
            <small>Up to {p.max_units} units</small>
          </label>
        ))}</div>
        <p>Online registration is coming soon.</p>
        <Link className="cta" href="/login">Sign in</Link>
      </div></section>
    </Tower>
  );
}
