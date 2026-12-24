import { themeCss } from '@/lib/site';
export const dynamic = 'force-dynamic';
import './globals.css';
export const metadata = { title: 'PICMA TenaNest' };
export default async function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>
    <style>{await themeCss()}</style>
    <header className="topbar"><a href="/">PICMA TenaNest</a><span><a href="/login">Sign in</a> <a className="cta" href="/register">Get Started</a></span></header>
    {children}
  </body></html>;
}
