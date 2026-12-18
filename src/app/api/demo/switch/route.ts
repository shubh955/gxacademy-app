import { z } from 'zod';
import { db } from '@/lib/db';
import { startSession, logout } from '@/lib/auth';
import { handler, body, ok, fail } from '@/lib/api';

// Demo only (DEMO_MODE=true): log in as another demo user without a password.
export const POST = handler(async (req: Request) => {
  if (process.env.DEMO_MODE !== 'true') return fail(404, 'Not found');
  const { userId } = await body(req, z.object({ userId: z.number().int() }));
  const u = await db.user.findUnique({ where: { id: userId } });
  if (!u || u.status !== 'active') return fail(404, 'User not found');
  await logout();
  await startSession(u.id);
  return ok();
});
