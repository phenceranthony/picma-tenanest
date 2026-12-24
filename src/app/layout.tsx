import { themeCss } from '@/lib/site';
export const dynamic = 'force-dynamic';
import './globals.css';
export const metadata = { title: 'PICMA TenaNest' };
export default async function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>
    <style>{await themeCss()}</style>
    <header className="topbar">
      <a className="brand" href="/"><img src="/icon.png" alt="" width={36} height={36} /><span>PICMA<small>TenaNest</small></span></a>
      <nav aria-label="Main"><a href="/features">Features</a><a href="/pricing">Pricing</a><a href="/demo">Demo</a><a href="/login">Sign in</a><a className="cta" href="/register">Get Started</a></nav>
    </header>
    {children}
  </body></html>;
}
