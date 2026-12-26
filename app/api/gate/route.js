import { err, idRule, session } from '@/lib/auth';

// What the gate screen has to ask for.
export async function GET() {
  return (await session('gate')) ? Response.json({ idCard: await idRule() }) : err(401, 'login');
}
