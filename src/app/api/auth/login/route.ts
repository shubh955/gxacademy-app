import { z } from 'zod';
import { login } from '@/lib/auth';
import { handler, body, ok, fail } from '@/lib/api';

const S = z.object({ email: z.string().min(3), password: z.string().min(1), redirectTo: z.string().optional() });

export const POST = handler(async (req: Request) => {
  const b = await body(req, S);
  const r = await login(b.email, b.password);
  if (!r.ok) return fail(401, (r as { error: string }).error);
  // Only allow redirects to our own pages.
  const to = b.redirectTo && b.redirectTo.startsWith('/') && !b.redirectTo.startsWith('//') ? b.redirectTo : '/';
  return ok({ ok: true, redirect: to });
});
