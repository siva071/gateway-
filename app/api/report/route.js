import { q } from '@/lib/db';
import { err, session } from '@/lib/auth';

// Counts for the last 7 or 30 days, Indian time. Residents are not counted.
export async function GET(req) {
  if (!(await session('admin'))) return err(401, 'login');
  const days = new URL(req.url).searchParams.get('days') === '30' ? 30 : 7;
  const L = `(in_at AT TIME ZONE 'Asia/Kolkata')`, first = `(now() AT TIME ZONE 'Asia/Kolkata')::date - ${days - 1}`;
  const from = `FROM visits v WHERE v.purpose <> 'resident' AND in_at IS NOT NULL AND ${L}::date >= ${first}`;
  const byDay = await q(`SELECT to_char(d, 'YYYY-MM-DD') AS k, (SELECT count(*)::int ${from} AND ${L}::date = d::date) AS n
    FROM generate_series((${first})::timestamp, (now() AT TIME ZONE 'Asia/Kolkata')::date::timestamp, interval '1 day') d ORDER BY d`);
  const byHour = await q(`SELECT h AS k, (SELECT count(*)::int ${from} AND extract(hour FROM ${L}) = h) AS n FROM generate_series(0,23) h ORDER BY h`);
  const byWhy = await q(`SELECT CASE WHEN purpose IN ('guest','delivery','service') THEN purpose ELSE 'other' END AS k, count(*)::int AS n ${from} GROUP BY 1 ORDER BY 2 DESC`);
  const byFlat = await q(`SELECT f.number AS k, x.n FROM (SELECT flat_id, count(*)::int AS n ${from} GROUP BY 1) x JOIN flats f ON f.id=x.flat_id ORDER BY 2 DESC, 1 LIMIT 5`);
  const [sum] = await q(`SELECT count(*)::int AS total, count(*) FILTER (WHERE by_pass)::int AS passes, round(avg(extract(epoch FROM out_at - in_at)) / 60)::int AS stay ${from}`);
  return Response.json({ ...sum, byDay, byHour, byWhy, byFlat });
}
