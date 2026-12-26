import { q, STATUS } from './db';

export function register(url, limit) {
  const p = new URL(url).searchParams;
  const where = [], args = [];
  const add = (sql, v) => { args.push(v); where.push(sql.replaceAll('?', `$${args.length}`)); };
  const day = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? '') && !isNaN(Date.parse(d));
  if (day(p.get('from'))) add(`v.requested_at >= (?::date)::timestamp AT TIME ZONE 'Asia/Kolkata'`, p.get('from'));
  if (day(p.get('to'))) add(`v.requested_at < (?::date + 1)::timestamp AT TIME ZONE 'Asia/Kolkata'`, p.get('to'));
  const find = (p.get('q') ?? '').trim().toLowerCase().slice(0, 80);
  if (find) add('(position(? in lower(v.name)) > 0 OR position(? in v.phone) > 0 OR position(? in lower(f.number)) > 0 OR position(? in lower(v.purpose)) > 0)', find);
  if (p.get('phone')) add('v.phone = ?', p.get('phone'));
  if (p.get('flat')) add('f.number = ?', p.get('flat'));
  if (p.get('inside') === '1') where.push("v.in_at IS NOT NULL AND v.out_at IS NULL AND v.purpose <> 'resident'");
  return q(`SELECT v.id, f.number AS flat, f.resident, v.name, v.phone, v.purpose, ${STATUS} AS status, v.requested_at, v.in_at, v.out_at,
      v.photo IS NOT NULL AS has_photo, v.id_photo IS NOT NULL AS has_id, v.id_taken, v.by_pass, v.audio IS NOT NULL AS has_audio, EXISTS (SELECT 1 FROM blocked b WHERE b.phone = v.phone) AS blocked
    FROM visits v JOIN flats f ON f.id=v.flat_id ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY v.requested_at DESC LIMIT ${limit}`, args);
}
