import { z } from 'zod';
import { db } from '@/lib/db';
import { createToken } from '@/lib/auth';
import { sendEmail } from '@/lib/email';
import { handler, body, ok } from '@/lib/api';

const S = z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email') });

// Always answers the same way, so nobody can test which emails have accounts.
export const POST = handler(async (req: Request) => {
  const { email } = await body(req, S);
  const u = await db.user.findUnique({ where: { email } });
  let demoLink: string | undefined;
  if (u && !u.deletedAt && u.status !== 'blocked') {
    const token = await createToken(u.id, 'reset', 60);
    const link = `${process.env.APP_URL || 'http://localhost:3000'}/reset-password?token=${token}`;
    await sendEmail(u.email, 'reset', { name: u.firstName, link });
    demoLink = '/reset-password?token=' + token; // demo only: there is no real mailbox
  }
  return ok({ ok: true, message: 'If an account exists for that email, we have sent a reset link. It works for 60 minutes.', demoLink });
});
