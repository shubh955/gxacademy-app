import { z } from 'zod';
import { db } from '@/lib/db';
import { sendEmail } from '@/lib/email';
import { handler, body, ok } from '@/lib/api';

const S = z.object({ name: z.string().trim().min(2).max(100), email: z.string().trim().email(), subject: z.string().max(60), message: z.string().trim().min(5).max(4000), website: z.string().max(0).optional() });
export const POST = handler(async (req: Request) => {
  const b = await body(req, S);
  await db.formEntry.create({ data: { form: 'contact', data: JSON.stringify(b) } });
  await sendEmail('support@demo-greencross.com.au', 'contact', { name: b.name, email: b.email, message: `[${b.subject}] ${b.message}` });
  return ok();
});
