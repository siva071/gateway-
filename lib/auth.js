import { cookies } from 'next/headers';
import { createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { q } from './db';

const NAME = { gate: 'gw_gate', owner: 'gw_owner', admin: 'gw_admin' };
const DAYS = { gate: 90, owner: 30, admin: 1 };

// Made once and kept in the database, unless given in the environment.
async function setting(key, make) {
  const [had] = await q('SELECT value FROM settings WHERE key=$1', [key]);
  if (had) return had.value;
  await q('INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING', [key, make()]);
  return (await q('SELECT value FROM settings WHERE key=$1', [key]))[0].value;
}
// auto: entry is given once the details are saved. ask: the resident decides.
export const entryMode = () => setting('entry', () => 'auto');
// must: every visitor shows an ID card. off: it is not asked for.
export const idRule = () => setting('id_card', () => 'must');
// on: a few seconds of the visitor's voice are kept with the entry.
export const voiceRule = () => setting('voice', () => 'on');
// A visitor inside for longer than this many hours is pointed out to the admin.
export const stayHours = async () => Number(await setting('stay_hours', () => '8'));
const secret = async () => process.env.SESSION_SECRET || (globalThis.__secret ??= await setting('session_secret', () => randomBytes(32).toString('hex')));
export const gatePin = async () => process.env.GATE_PIN || setting('gate_pin4', newPin);

const sign = async (s) => createHmac('sha256', await secret()).update(s).digest('base64url');
export async function same(a, b) {
  const key = await secret();
  const h = (x) => createHmac('sha256', key).update(String(x)).digest();
  return timingSafeEqual(h(a), h(b));
}

export const newPin = () => String(randomInt(0, 10000)).padStart(4, '0');
export function hashPin(pin) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(pin, salt, 32).toString('hex')}`;
}
export function checkPin(pin, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(scryptSync(String(pin), salt, 32), Buffer.from(hash, 'hex'));
}

// Changing a password or PIN changes this value, which logs old sessions out.
const stamp = async (role, pinHash) => (await sign(role === 'owner' ? pinHash : role === 'gate' ? await gatePin() : process.env.ADMIN_PASSWORD)).slice(0, 12);

export async function startSession(role, flat) {
  const body = Buffer.from(JSON.stringify({ role, flatId: flat?.id, v: await stamp(role, flat?.pin_hash), exp: Date.now() + DAYS[role] * 864e5 })).toString('base64url');
  (await cookies()).set(NAME[role], `${body}.${await sign(body)}`, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: DAYS[role] * 86400,
    secure: process.env.COOKIE_SECURE === '1' || !!process.env.VERCEL,
  });
}
export async function endSession(role) { if (NAME[role]) (await cookies()).delete(NAME[role]); }

export async function session(role) {
  const raw = (await cookies()).get(NAME[role])?.value;
  if (!raw) return null;
  const [body, mac] = raw.split('.');
  if (!mac || !(await same(mac, await sign(body)))) return null;
  const s = JSON.parse(Buffer.from(body, 'base64url'));
  if (s.role !== role || s.exp < Date.now()) return null;
  if (role !== 'owner') return s.v === (await stamp(role)) ? s : null;
  const [flat] = await q('SELECT id, number, resident, pin_hash FROM flats WHERE id=$1 AND active', [s.flatId]);
  return flat && s.v === (await stamp(role, flat.pin_hash)) ? { role, flatId: flat.id, number: flat.number, resident: flat.resident } : null;
}

// Every 5th wrong try locks that login: 15 minutes, then 30, 60 and so on up to a day,
// because a 4-digit PIN is easy to guess otherwise. A correct login or a new PIN resets it.
// Each try is counted before the PIN is checked, so many sent at once cannot slip through.
export async function allowTry(key, maxMinutes = 1440) {
  const rows = await q(`INSERT INTO login_locks AS l (key, n, until) VALUES ($1, 1, '-infinity')
    ON CONFLICT (key) DO UPDATE SET n = l.n + 1,
      until = CASE WHEN (l.n + 1) % 5 = 0
        THEN now() + least(15 * power(2, least((l.n + 1) / 5 - 1, 7)), $2::int) * interval '1 minute'
        ELSE '-infinity' END
    WHERE l.until <= now() RETURNING n`, [key, maxMinutes]);
  return rows.length > 0;
}
export const cleared = (key) => q('DELETE FROM login_locks WHERE key=$1', [key]);

export const isJpeg = (x, max) => typeof x === 'string' && x.length <= max && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x);
export const isAudio = (x) => typeof x === 'string' && x.length <= 700000 && /^data:audio\/(webm|mp4|ogg);base64,[A-Za-z0-9+/=]+$/.test(x);
export const err = (status, error) => Response.json({ error }, { status });
export const readJson = async (req) => { const b = await req.json().catch(() => null); return b && typeof b === 'object' ? b : {}; };
