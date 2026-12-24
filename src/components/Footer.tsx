import Link from 'next/link';
export default function Footer() {
  return <footer>{['about', 'features', 'pricing', 'countries', 'contact', 'privacy', 'terms'].map((s) => <Link key={s} href={`/${s}`}>{s[0].toUpperCase() + s.slice(1)}</Link>)}<Link href="/demo">Live demo</Link><span>© PICMA</span></footer>;
}
