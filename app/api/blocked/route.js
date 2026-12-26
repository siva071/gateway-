import { q } from '@/lib/db';
import { err, readJson, session } from '@/lib/auth';

// A blocked phone number is refused at the gate.
export async function POST(req) {
  if (!(await session('admin'))) return err(401, 'login');
  const { phone, blocked } = await readJson(req);
  if (!/^\d{10}$/.test(phone ?? '')) return err(400, 'phone');
  if (blocked) await q('INSERT INTO blocked (phone) VALUES ($1) ON CONFLICT DO NOTHING', [phone]);
  else await q('DELETE FROM blocked WHERE phone=$1', [phone]);
  return Response.json({ blocked: !!blocked });
}
