import './globals.css';
export const metadata = { title: 'PICMA TenaNest' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>
    <header className="topbar"><a href="/">PICMA TenaNest</a><span><a href="/login">Sign in</a> <a className="cta" href="/register">Get Started</a></span></header>
    {children}
  </body></html>;
}
