export const dynamic = 'force-dynamic';
export const GET = () => Response.json({ v: process.env.NEXT_PUBLIC_BUILD }, { headers: { 'Cache-Control': 'no-store' } });
