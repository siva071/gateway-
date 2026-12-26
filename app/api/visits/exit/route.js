import { q } from '@/lib/db';
import { err, readJson, session } from '@/lib/auth';

// Leaving takes the last 4 digits of the phone number. If two people inside share them, they pick their name.
export async function POST(req) {
  if (!(await session('gate'))) return err(401, 'login');
  const b = await readJson(req);
  const end = String(b.last4 ?? b.phone ?? '').replace(/\D/g, '').slice(-10);
  if (end.length < 4) return err(400, 'last4');
  const inside = await q(`SELECT DISTINCT ON (phone) id, name, phone FROM visits
    WHERE in_at IS NOT NULL AND out_at IS NULL AND purpose <> 'resident' AND right(phone, $2::int) = $1 ORDER BY phone, in_at DESC`, [end, end.length]);
  const who = b.id ? inside.filter((v) => v.id === Number(b.id)) : inside;
  if (!who.length) return err(404, 'not_inside');
  if (who.length > 1) return Response.json({ choose: who.map(({ id, name }) => ({ id, name })) });
  const rows = await q('UPDATE visits SET out_at=now() WHERE phone=$1 AND in_at IS NOT NULL AND out_at IS NULL RETURNING out_at', [who[0].phone]);
  return rows.length ? Response.json({ name: who[0].name, out_at: rows[0].out_at }) : err(404, 'not_inside');
}
