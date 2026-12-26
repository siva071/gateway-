import { q } from '@/lib/db';
import { allowTry, cleared, err, readJson, session } from '@/lib/auth';

// Looks a code up at the gate. It is used up only when the visit is saved.
export async function POST(req) {
  if (!(await session('gate'))) return err(401, 'login');
  const code = String((await readJson(req)).code ?? '');
  if (!/^\d{6}$/.test(code)) return err(400, 'pass');
  if (!(await allowTry('pass', 15))) return err(429, 'passlock');
  const [p] = await q(`SELECT p.name, f.id AS "flatId", f.number AS flat FROM passes p JOIN flats f ON f.id=p.flat_id AND f.active
    WHERE p.code=$1 AND p.used_at IS NULL AND p.valid_until > now()`, [code]);
  if (!p) return err(404, 'pass');
  await cleared('pass');
  return Response.json({ ...p, code });
}
