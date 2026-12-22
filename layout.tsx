import './globals.css';
export const metadata = { title: 'PICMA TenaNest' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
