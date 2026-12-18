// My Profile: the learner edits their own details. (Card details and subscription stay in Let's Talk Vet.)
import { z } from 'zod';
import { db } from '@/lib/db';
import { handler, body, ok, apiUser } from '@/lib/api';

const S = z.object({
  firstName: z.string().trim().min(1).max(60), lastName: z.string().trim().min(1).max(60), displayName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30), jobTitle: z.string().trim().max(80), city: z.string().trim().max(80), country: z.string().trim().max(60),
  profession: z.enum(['vet', 'nurse', 'tech', 'student', 'other']),
});
export const GET = handler(async () => ok({ user: await apiUser() }));
export const PATCH = handler(async (req: Request) => {
  const u = await apiUser();
  const b = await body(req, S);
  await db.user.update({ where: { id: u.id }, data: b });
  return ok();
});
