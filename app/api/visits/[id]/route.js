import { q, STATUS } from '@/lib/db';
import { err, readJson, session } from '@/lib/auth';

export async function GET(_req, { params }) {
  if (!(await session('gate'))) return err(401, 'login');
  const [v] = await q(`SELECT ${STATUS} AS status, in_at FROM visits v WHERE id=$1`, [Number((await params).id) || 0]);
  return v ? Response.json(v) : err(404, 'not_found');
}

export async function PATCH(req, { params }) {
  const id = Number((await params).id) || 0;
  const { decision } = await readJson(req);
  if (decision === 'cancelled') {
    if (!(await session('gate'))) return err(401, 'login');
    await q(`UPDATE visits SET status='cancelled' WHERE id=$1 AND status='pending'`, [id]);
    return Response.json({ ok: true });
  }
  // The admin records an exit when a visitor left without doing it at the gate.
  if (decision === 'out') {
    if (!(await session('admin'))) return err(401, 'login');
    const [v] = await q('UPDATE visits SET out_at=now() WHERE id=$1 AND in_at IS NOT NULL AND out_at IS NULL RETURNING out_at', [id]);
    return v ? Response.json(v) : err(409, 'closed');
  }
  if (!['approved', 'denied'].includes(decision)) return err(400, 'missing');
  const s = await session('owner');
  if (!s) return err(401, 'login');
  // Only the visit's own flat can decide, once, while it is still waiting.
  const [v] = await q(`UPDATE visits SET status=$3::text, in_at=CASE WHEN $3::text='approved' THEN now() END
    WHERE id=$1 AND flat_id=$2 AND status='pending' AND requested_at >= now() - interval '5 minutes' RETURNING status`, [id, s.flatId, decision]);
  return v ? Response.json(v) : err(409, 'closed');
}
