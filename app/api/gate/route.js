import { err, idRule, session, voiceRule } from '@/lib/auth';

// What the gate screen has to ask for.
export async function GET() {
  return (await session('gate')) ? Response.json({ idCard: await idRule(), voice: await voiceRule() }) : err(401, 'login');
}
