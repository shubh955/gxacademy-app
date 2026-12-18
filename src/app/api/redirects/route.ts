import { db } from '@/lib/db';
import { NextResponse } from 'next/server';

// Active redirects for the middleware (read every 30 seconds).
export async function GET() {
  const rows = await db.redirect.findMany({ where: { active: true } });
  return NextResponse.json(Object.fromEntries(rows.map(r => [r.fromPath, { to: r.toPath, code: r.code }])));
}
