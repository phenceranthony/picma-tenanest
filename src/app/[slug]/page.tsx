import { notFound } from 'next/navigation';
import Footer from '@/components/Footer';
import { plans, sections } from '@/lib/site';
import { asAdmin } from '@/lib/db';

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!['about', 'features', 'pricing', 'countries', 'contact', 'privacy', 'terms'].includes(slug)) notFound();
  const list = await sections(slug);
  const price = slug === 'pricing' ? await plans() : [];
  const countries = slug === 'countries' ? await asAdmin(async (db) => (await db.query('SELECT name, currency, capabilities FROM countries ORDER BY name')).rows) : [];
  return (
    <>
      <main className="wide">
        {list.map((s) => <section key={s.id}><h2>{s.heading}</h2><p className="pre">{s.body}</p></section>)}
        {price.map((p) => <p key={p.id}><strong>{p.name}</strong>: {Number(p.price) ? `${p.currency} ${Number(p.price).toLocaleString('en-UG')}` : 'Free'}, up to {p.max_units} units</p>)}
        {countries.map((c) => <p key={c.name}><strong>{c.name}</strong> ({c.currency}). {c.capabilities}</p>)}
      </main>
      <Footer />
    </>
  );
}
