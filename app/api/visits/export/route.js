import { register } from '@/lib/register';
import { err, session } from '@/lib/auth';

export async function GET(req) {
  if (!(await session('admin'))) return err(401, 'login');
  const time = (d) => (d ? new Date(d).toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }) : '');
  // A leading ' stops Excel from running visitor-typed text as a formula.
  const cell = (x) => `"${String(x ?? '').replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;
  const rows = (await register(req.url, 50000)).map((v) => [v.flat, v.name, v.phone, v.purpose, v.status, time(v.requested_at), time(v.in_at), time(v.out_at), v.id_taken ? 'Yes' : 'No', v.by_pass ? 'Yes' : 'No']);
  const csv = '\ufeff' + [['Flat', 'Name', 'Phone', 'Purpose', 'Status', 'Requested', 'In', 'Out', 'ID card shown', 'Guest pass'], ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="gate-register.csv"' } });
}
