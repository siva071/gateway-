import { forgetIds, q, STATUS } from '@/lib/db';
import { register } from '@/lib/register';
import { entryMode, err, idRule, isAudio, isJpeg, readJson, session, voiceRule } from '@/lib/auth';

export async function GET(req) {
  if (new URL(req.url).searchParams.get('as') === 'admin') {
    return (await session('admin')) ? Response.json(await register(req.url, 500)) : err(401, 'login');
  }
  const s = await session('owner');
  if (!s) return err(401, 'login');
  return Response.json(await q(`SELECT v.id, v.name, v.phone, v.purpose, ${STATUS} AS status, v.requested_at, v.in_at, v.out_at,
    v.photo IS NOT NULL AS has_photo FROM visits v WHERE v.flat_id=$1 ORDER BY v.requested_at DESC LIMIT 30`, [s.flatId]));
}

export async function POST(req) {
  if (!(await session('gate'))) return err(401, 'login');
  const b = await readJson(req);
  const name = String(b.name ?? '').trim().slice(0, 80);
  const phone = String(b.phone ?? '').replace(/\D/g, '').slice(-10);
  if (!name) return err(400, 'name');
  if (!/^[6-9]\d{9}$/.test(phone)) return err(400, 'phone');
  // guest, delivery, service, or the visitor's own words
  const purpose = String(b.purpose ?? '').trim().slice(0, 60);
  if (!purpose || purpose === 'resident') return err(400, 'missing');
  const photo = b.photo || null;
  if (photo && !isJpeg(photo, 300000)) return err(400, 'photo');
  const rule = await idRule(), card = rule === 'off' ? null : b.idPhoto || null;
  if (card ? !isJpeg(card, 1500000) : rule === 'must') return err(400, 'id');
  const [bad] = await q('SELECT 1 FROM blocked WHERE phone=$1', [phone]);
  const status = bad ? 'denied' : (await entryMode()) === 'auto' ? 'approved' : 'pending';
  // A missing recording never keeps anyone out: the microphone may be broken.
  const audio = isAudio(b.audio) && (await voiceRule()) === 'on' ? b.audio : null;
  // A guest pass: the resident agreed in advance. The code picks the flat and is used up in the same step.
  if (b.pass) {
    if (bad) return err(403, 'refused');
    const [row] = await q(`WITH p AS (UPDATE passes SET used_at=now() WHERE code=$1 AND used_at IS NULL AND valid_until > now()
        AND EXISTS (SELECT 1 FROM flats f WHERE f.id=flat_id AND f.active) RETURNING flat_id)
      INSERT INTO visits (flat_id, name, phone, purpose, photo, status, in_at, id_photo, id_taken, by_pass, audio)
      SELECT flat_id, $2, $3, $4, $5, 'approved', now(), $6::text, $6::text IS NOT NULL, TRUE, $7 FROM p RETURNING id, status, in_at`,
      [String(b.pass), name, phone, purpose, photo, card, audio]);
    await forgetIds();
    return row ? Response.json(row, { status: 201 }) : err(409, 'pass');
  }
  const [row] = await q(`INSERT INTO visits (flat_id, name, phone, purpose, photo, status, in_at, id_photo, id_taken, audio)
    SELECT id, $2, $3, $4, $5, $6::text, CASE WHEN $6::text='approved' THEN now() END, $7::text, $7::text IS NOT NULL, $8 FROM flats WHERE id=$1 AND active RETURNING id, status, in_at`,
    [Number(b.flatId) || 0, name, phone, purpose, photo, status, card, audio]);
  await forgetIds();
  return row ? Response.json(row, { status: 201 }) : err(400, 'flat');
}
