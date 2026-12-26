import { ID_DAYS, q } from '@/lib/db';
import { err, session } from '@/lib/auth';

const file = (url, cache) => new Response(Buffer.from(url.split(',')[1], 'base64'), { headers: { 'Content-Type': url.slice(5, url.indexOf(';')), 'Cache-Control': cache } });

export async function GET(req, { params }) {
  const admin = await session('admin');
  // The ID card and the voice are for the admin only, never for residents.
  const of = { id: 'id_photo', audio: 'audio' }[new URL(req.url).searchParams.get('of')];
  if (of) {
    if (!admin) return err(401, 'login');
    const [c] = await q(`SELECT ${of} AS data FROM visits WHERE id=$1 AND requested_at >= now() - $2::int * interval '1 day'`, [Number((await params).id) || 0, ID_DAYS]);
    return c?.data ? file(c.data, 'no-store') : err(404, 'not_found');
  }
  const owner = admin ? null : await session('owner');
  if (!admin && !owner) return err(401, 'login');
  const [v] = await q('SELECT flat_id, photo FROM visits WHERE id=$1', [Number((await params).id) || 0]);
  if (!v?.photo || (owner && v.flat_id !== owner.flatId)) return err(404, 'not_found');
  return file(v.photo, 'private, max-age=3600');
}
