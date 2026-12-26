import { q } from '@/lib/db';
import { allowTry, checkPin, cleared, endSession, err, gatePin, readJson, same, session, startSession } from '@/lib/auth';

export async function GET(req) {
  const role = new URL(req.url).searchParams.get('role');
  if (!['gate', 'owner', 'admin'].includes(role)) return err(400, 'bad_role');
  let s = await session(role);
  // Where the admin is already logged in, the gate screen opens without a PIN, and any lock is lifted.
  if (!s && role === 'gate' && await session('admin')) {
    await cleared('gate');
    await startSession('gate');
    s = { role };
  }
  if (s && role === 'admin') return Response.json({ gatePin: await gatePin() });
  return Response.json(s ? { number: s.number, resident: s.resident } : null);
}

export async function POST(req) {
  const { role, flat, secret } = await readJson(req);
  // A logged-in admin may open the gate screen on this device without the gate PIN.
  if (role === 'gate' && !secret && await session('admin')) {
    await cleared('gate');
    await startSession('gate');
    return Response.json({ ok: true });
  }
  if (!['gate', 'owner', 'admin'].includes(role) || !secret) return err(400, 'missing');
  const number = String(flat ?? '').trim().toUpperCase();
  const key = role === 'owner' ? `owner:${number.slice(0, 12)}` : role;
  let row, ok;
  if (role === 'owner') {
    [row] = await q('SELECT * FROM flats WHERE number=$1 AND active', [number]);
    if (!row) return err(401, 'wrong');
    if (!(await allowTry(key))) return err(429, 'locked');
    ok = checkPin(String(secret).trim(), row.pin_hash);
  } else {
    if (!(await allowTry(key, role === 'admin' ? 15 : 1440))) return err(429, 'locked');
    const want = (role === 'gate' ? await gatePin() : process.env.ADMIN_PASSWORD ?? '').trim();
    if (!want) return err(503, 'not_set');
    ok = await same(String(secret).trim(), want);
  }
  if (!ok) return err(401, 'wrong');
  await cleared(key);
  await startSession(role, row);
  return Response.json({ ok: true });
}

export async function DELETE(req) {
  await endSession(new URL(req.url).searchParams.get('role'));
  return Response.json({ ok: true });
}
