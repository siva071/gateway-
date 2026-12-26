import { q } from '@/lib/db';
import { allowTry, checkPin, cleared, entryMode, err, readJson, session } from '@/lib/auth';

// A resident passing the gate. With automatic entry their word is enough, as for visitors.
// When approval is required, they prove it with the PIN of their flat.
export async function POST(req) {
  if (!(await session('gate'))) return err(401, 'login');
  const b = await readJson(req);
  const [flat] = await q('SELECT id, number, resident, pin_hash FROM flats WHERE id=$1 AND active', [Number(b.flatId) || 0]);
  if (!flat) return err(400, 'flat');
  if (b.way === 'out') {
    const rows = await q(`UPDATE visits SET out_at=now() WHERE id = (SELECT id FROM visits WHERE flat_id=$1 AND purpose='resident' AND in_at IS NOT NULL AND out_at IS NULL ORDER BY in_at DESC LIMIT 1) RETURNING id`, [flat.id]);
    // Left without having come in through the gate: still worth a line in the register.
    if (!rows.length) await q(`INSERT INTO visits (flat_id, name, phone, purpose, status, out_at) VALUES ($1,$2,'','resident','approved',now())`, [flat.id, flat.resident]);
    return Response.json({ status: 'approved', flat: flat.number });
  }
  if ((await entryMode()) === 'ask') {
    if (!b.pin) return err(403, 'pin');
    const key = `owner:${flat.number}`;
    if (!(await allowTry(key))) return err(429, 'locked');
    if (!checkPin(String(b.pin), flat.pin_hash)) return err(401, 'wrong');
    await cleared(key);
  }
  const photo = typeof b.photo === 'string' && b.photo.length <= 300000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.photo) ? b.photo : null;
  await q(`INSERT INTO visits (flat_id, name, phone, purpose, photo, status, in_at) VALUES ($1,$2,'','resident',$3,'approved',now())`, [flat.id, flat.resident, photo]);
  return Response.json({ status: 'approved', flat: flat.number });
}
