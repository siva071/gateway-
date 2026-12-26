import { ID_DAYS, q } from '@/lib/db';
import { err, session } from '@/lib/auth';

const jpeg = (url, cache) => new Response(Buffer.from(url.split(',')[1], 'base64'), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': cache } });

export async function GET(req, { params }) {
  const admin = await session('admin');
  // The ID card is for the admin only, never for residents.
  if (new URL(req.url).searchParams.get('of') === 'id') {
    if (!admin) return err(401, 'login');
    const [c] = await q(`SELECT id_photo FROM visits WHERE id=$1 AND requested_at >= now() - $2::int * interval '1 day'`, [Number((await params).id) || 0, ID_DAYS]);
    return c?.id_photo ? jpeg(c.id_photo, 'no-store') : err(404, 'not_found');
  }
  const owner = admin ? null : await session('owner');
  if (!admin && !owner) return err(401, 'login');
  const [v] = await q('SELECT flat_id, photo FROM visits WHERE id=$1', [Number((await params).id) || 0]);
  if (!v?.photo || (owner && v.flat_id !== owner.flatId)) return err(404, 'not_found');
  return jpeg(v.photo, 'private, max-age=3600');
}
