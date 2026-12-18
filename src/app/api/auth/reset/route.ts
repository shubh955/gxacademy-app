import { z } from 'zod';
import { db } from '@/lib/db';
import { consumeToken } from '@/lib/auth';
import { hashPassword } from '@/lib/password';
import { audit } from '@/lib/audit';
import { handler, body, ok, fail } from '@/lib/api';

const S = z.object({
  token: z.string().min(10), kind: z.enum(['reset', 'invite']).default('reset'),
  password: z.string().min(8, 'At least 8 characters').regex(/[0-9]/, 'Include a number').regex(/[A-Za-z]/, 'Include a letter'),
});

export const POST = handler(async (req: Request) => {
  const b = await body(req, S);
  const t = await consumeToken(b.token, b.kind);
  if (!t) return fail(400, 'This link has expired or was already used. Please ask for a new one.');
  await db.user.update({ where: { id: t.userId }, data: { passwordHash: hashPassword(b.password) } });
  // End every open session, so an old login cannot continue after a reset.
  await db.session.updateMany({ where: { userId: t.userId, endedAt: null }, data: { endedAt: new Date(), endReason: 'password_reset' } });
  await audit(null, 'password_reset', 'user', t.userId, 'Password changed with an emailed link');
  return ok({ ok: true });
});
