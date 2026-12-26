import { q } from '@/lib/db';
import { cleared, entryMode, err, gatePin, idRule, newPin, readJson, session, stayHours, voiceRule } from '@/lib/auth';

export async function GET() {
  if (!(await session('admin'))) return err(401, 'login');
  return Response.json({ entry: await entryMode(), idCard: await idRule(), stayHours: await stayHours(), voice: await voiceRule(), gatePin: await gatePin(), gatePinFixed: !!process.env.GATE_PIN });
}

export async function PATCH(req) {
  if (!(await session('admin'))) return err(401, 'login');
  const { entry, idCard, stayHours: hours, voice } = await readJson(req);
  const [key, value] = ['auto', 'ask'].includes(entry) ? ['entry', entry] : ['must', 'off'].includes(idCard) ? ['id_card', idCard] : [4, 8, 12, 24].includes(hours) ? ['stay_hours', String(hours)] : ['on', 'off'].includes(voice) ? ['voice', voice] : [];
  if (!key) return err(400, 'missing');
  await q(`INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2`, [key, value]);
  return Response.json(key === 'entry' ? { entry } : key === 'id_card' ? { idCard } : key === 'voice' ? { voice } : { stayHours: hours });
}

// New gate PIN. Every gate tablet has to enter it again.
export async function POST() {
  if (!(await session('admin'))) return err(401, 'login');
  if (process.env.GATE_PIN) return err(409, 'closed');
  const pin = newPin();
  await q(`INSERT INTO settings (key, value) VALUES ('gate_pin4', $1) ON CONFLICT (key) DO UPDATE SET value = $1`, [pin]);
  await cleared('gate');
  return Response.json({ gatePin: pin });
}
