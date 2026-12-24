import { get } from '@vercel/blob';
import { pool } from '@/lib/db';

export async function GET(req: Request, { params }: { params: Promise<{ slot: string }> }) {
  const { slot } = await params;
  try {
    const m = (await pool.query('SELECT path, mime FROM media WHERE slot=$1', [slot])).rows[0];
    const f = m && (await get(m.path, { access: 'private' }));
    if (f?.stream) return new Response(f.stream, { headers: { 'Content-Type': m.mime, 'Cache-Control': 'public, max-age=60', 'X-Content-Type-Options': 'nosniff' } });
  } catch (e) { console.error('media', e); }
  return Response.redirect(new URL('/towers.jpg', req.url), 307);
}
