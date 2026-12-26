import { randomInt } from 'node:crypto';
import { q } from '@/lib/db';
import { err, readJson, session } from '@/lib/auth';

const LIVE = 'used_at IS NULL AND valid_until > now()';

// A resident makes a code for a guest they expect. It works once, for their own flat only.
export async function GET() {
  const s = await session('owner');
  if (!s) return err(401, 'login');
  return Response.json(await q(`SELECT id, name, code, valid_until FROM passes WHERE flat_id=$1 AND ${LIVE} ORDER BY valid_until`, [s.flatId]));
}

export async function POST(req) {
  const s = await session('owner');
  if (!s) return err(401, 'login');
  const b = await readJson(req);
  const name = String(b.name ?? '').trim().slice(0, 80), days = Number(b.days);
  if (!name) return err(400, 'guest');
  if (![1, 3, 7].includes(days)) return err(400, 'missing');
  const [{ n }] = await q(`SELECT count(*)::int AS n FROM passes WHERE flat_id=$1 AND ${LIVE}`, [s.flatId]);
  if (n >= 20) return err(409, 'many');
  await q(`DELETE FROM passes WHERE valid_until < now() - interval '30 days'`);
  for (let i = 0; i < 5; i++) {
    const code = String(randomInt(0, 1000000)).padStart(6, '0');
    // Valid to the end of the last day, Indian time. Codes stay unique, so an old one never opens the gate again.
    const [row] = await q(`INSERT INTO passes (flat_id, name, code, valid_until) VALUES ($1,$2,$3,
      (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') + $4::int * interval '1 day') AT TIME ZONE 'Asia/Kolkata')
      ON CONFLICT (code) DO NOTHING RETURNING id, name, code, valid_until`, [s.flatId, name, code, days]);
    if (row) return Response.json(row, { status: 201 });
  }
  return err(503, 'net');
}

export async function DELETE(req) {
  const s = await session('owner');
  if (!s) return err(401, 'login');
  await q('DELETE FROM passes WHERE id=$1 AND flat_id=$2 AND used_at IS NULL', [Number(new URL(req.url).searchParams.get('id')) || 0, s.flatId]);
  return Response.json({ ok: true });
}
