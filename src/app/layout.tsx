import './globals.css';
export const metadata = { title: 'PICMA TenaNest' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>
    <header className="topbar"><a href="/">PICMA TenaNest</a><a className="cta" href="/login">Sign in</a></header>
    {children}
  </body></html>;
}
