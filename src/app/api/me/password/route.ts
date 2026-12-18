import { z } from 'zod';
import { db } from '@/lib/db';
import { verifyPassword, hashPassword } from '@/lib/password';
import { handler, body, ok, fail, apiUser } from '@/lib/api';

const S = z.object({ current: z.string().min(1), next: z.string().min(8, 'At least 8 characters').regex(/[0-9]/, 'Include a number').regex(/[A-Za-z]/, 'Include a letter') });
export const POST = handler(async (req: Request) => {
  const u = await apiUser();
  const b = await body(req, S);
  const row = await db.user.findUnique({ where: { id: u.id } });
  if (!row || !verifyPassword(b.current, row.passwordHash).ok) return fail(422, 'Your current password is not correct.', { current: 'Not correct' });
  await db.user.update({ where: { id: u.id }, data: { passwordHash: hashPassword(b.next) } });
  return ok();
});
