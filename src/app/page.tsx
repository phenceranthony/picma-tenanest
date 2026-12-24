import Link from 'next/link';
import Footer from '@/components/Footer';
import Tower from '@/components/Tower';
import { plans, sections } from '@/lib/site';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [list, s] = await Promise.all([plans(), sections('home')]);
  const [hero, lobby, residence, ...more] = s;
  return (
    <>
      <Tower>
        <section id="exterior"><div className="panel">
          <img className="logo" src="/logo.png" alt="PICMA TenaNest" />
          <h1>{hero?.heading ?? 'Your property. Your rules. One nest.'}</h1>
          <p>{hero?.body ?? 'Take control of your entire property business from one intelligent platform.'}</p>
          <Link className="cta" href="/register">Get Started</Link> <Link className="cta" href="/demo">Explore Live Demo</Link>
        </div></section>
        <section id="lobby"><div className="panel wide-panel"><h2>{lobby?.heading}</h2><p>{lobby?.body}</p>
          <p><small>DEMO preview of your dashboard</small></p>
          <div className="stats">{[['Units', '12'], ['Occupied', '10'], ['Vacant', '2']].map(([k, v]) => <div className="card" key={k}><span>{k}</span><strong>{v}</strong></div>)}
            <div className="card"><span>Occupancy</span><strong>83%</strong><i className="donut" style={{ ['--v' as string]: '83%' }} /></div></div>
        </div></section>
        <section id="residence"><div className="panel"><h2>{residence?.heading}</h2><p>{residence?.body}</p></div></section>
        <section className="more"><div className="tiles">{more.map((m) => <div className="panel" key={m.id}><h2>{m.heading}</h2><p>{m.body}</p></div>)}</div></section>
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
          <Link className="cta" href="/register">Register as a landlord</Link>
        </div></section>
      </Tower>
      <Footer />
    </>
  );
}
