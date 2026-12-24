import Link from 'next/link';

export default function Shell({ nav, active, user, search, cta, children }: {
  nav: [string, string][]; active: string; user: string; search?: string; cta?: [string, string]; children: React.ReactNode }) {
  return (
    <div className="shell">
      <aside>
        <Link href="/" className="brand"><img src="/icon.png" alt="" width={36} height={36} /><span>PICMA<small>TenaNest</small></span></Link>
        <nav>{nav.map(([href, label]) => <Link key={href} href={href} aria-current={href === active ? 'page' : undefined}>{label}</Link>)}</nav>
        <p className="who">{user}</p>
      </aside>
      <div className="content">
        <div className="bar">
          {search ? <form action={search}><input name="q" placeholder="Search" aria-label="Search" /></form> : <span />}
          {cta && <Link className="btn-gold" href={cta[0]}>+ {cta[1]}</Link>}
        </div>
        {children}
      </div>
    </div>
  );
}
