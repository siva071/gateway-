import { q } from '@/lib/db';
import { cleared, err, hashPin, newPin, readJson, session } from '@/lib/auth';

// The gate tablet only gets flat numbers, never residents' names.
export async function GET() {
  if (await session('admin')) return Response.json(await q('SELECT id, number, resident FROM flats WHERE active ORDER BY number'));
  if (await session('gate')) return Response.json(await q('SELECT id, number FROM flats WHERE active ORDER BY number'));
  return err(401, 'login');
}

export async function POST(req) {
  if (!(await session('admin'))) return err(401, 'login');
  const b = await readJson(req);
  const number = String(b.number ?? '').trim().toUpperCase().slice(0, 12);
  const resident = String(b.resident ?? '').trim().slice(0, 80);
  if (!number || !resident) return err(400, 'missing');
  const pin = newPin();
  const [row] = await q(`INSERT INTO flats (number, resident, pin_hash) VALUES ($1,$2,$3)
    ON CONFLICT (number) WHERE active DO NOTHING RETURNING id, number`, [number, resident, hashPin(pin)]);
  if (!row) return err(409, 'exists');
  await cleared(`owner:${row.number}`);
  return Response.json({ ...row, pin });
}

// Reset a flat's PIN
export async function PATCH(req) {
  if (!(await session('admin'))) return err(401, 'login');
  const { id } = await readJson(req);
  const pin = newPin();
  const [row] = await q('UPDATE flats SET pin_hash=$2 WHERE id=$1 AND active RETURNING id, number', [Number(id) || 0, hashPin(pin)]);
  if (!row) return err(404, 'not_found');
  await cleared(`owner:${row.number}`);
  return Response.json({ ...row, pin });
}

// Old visits stay in the register; the flat is only hidden.
export async function DELETE(req) {
  if (!(await session('admin'))) return err(401, 'login');
  await q('UPDATE flats SET active=FALSE WHERE id=$1', [Number(new URL(req.url).searchParams.get('id')) || 0]);
  return Response.json({ ok: true });
}
