import { get } from '@vercel/blob';
import { requireUser } from '@/lib/auth';
import { asLandlord } from '@/lib/db';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(), { id } = await params;
  if (!u.landlord_id || u.role === 'tenant' || !/^[0-9a-f-]{36}$/.test(id)) return new Response('Not found', { status: 404 });
  const d = await asLandlord(u.landlord_id, async (db) => (await db.query('SELECT name, path, mime FROM documents WHERE id=$1', [id])).rows[0]);
  const file = d && (await get(d.path, { access: 'private' }));
  if (!file?.stream) return new Response('Not found', { status: 404 });
  return new Response(file.stream, { headers: { 'Content-Type': d.mime, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(d.name)}`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' } });
}
