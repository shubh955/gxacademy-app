// Registration (Gravity Forms "register" replacement). New sign-ups wait for approval.
import { z } from 'zod';
import { db } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { getSetting } from '@/lib/settings';
import { sendEmail } from '@/lib/email';
import { handler, body, ok, fail } from '@/lib/api';

const S = z.object({
  firstName: z.string().trim().min(1, 'Required').max(60), lastName: z.string().trim().min(1, 'Required').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email'), phone: z.string().trim().min(6, 'Enter a phone number').max(30),
  jobTitle: z.string().trim().min(2, 'Required').max(80), profession: z.enum(['vet', 'nurse', 'tech', 'student', 'other']),
  practice: z.string().trim().min(2, 'Required').max(120), city: z.string().trim().min(2, 'Required').max(80), country: z.string().trim().min(2).max(60),
  password: z.string().min(8, 'At least 8 characters').regex(/[0-9]/, 'Include a number').regex(/[A-Za-z]/, 'Include a letter'),
  terms: z.literal(true, { errorMap: () => ({ message: 'Please accept the terms' }) }),
  website: z.string().max(0).optional(), // hidden spam trap
});

export const POST = handler(async (req: Request) => {
  const b = await body(req, S);
  if (await db.user.findUnique({ where: { email: b.email } })) return fail(409, 'An account with this email already exists. Try logging in or resetting your password.', { email: 'Already registered' });
  const needsApproval = (await getSetting('registration_requires_approval')) !== 'false';
  const u = await db.user.create({ data: {
    email: b.email, passwordHash: hashPassword(b.password), firstName: b.firstName, lastName: b.lastName, displayName: `${b.profession === 'vet' ? 'Dr ' : ''}${b.firstName} ${b.lastName}`,
    phone: b.phone, jobTitle: b.jobTitle, profession: b.profession, city: b.city, country: b.country, status: needsApproval ? 'pending' : 'active',
  } });
  await db.formEntry.create({ data: { form: 'register', data: JSON.stringify({ userId: u.id, name: `${b.firstName} ${b.lastName}`, email: b.email, practice: b.practice, jobTitle: b.jobTitle }) } });
  await sendEmail(b.email, 'registration_received', { name: b.firstName });
  const admins = await db.user.findMany({ where: { role: 'vet_admin', deletedAt: null } });
  for (const a of admins) await sendEmail(a.email, 'admin_new_registration', { name: `${b.firstName} ${b.lastName}`, email: b.email });
  return ok({ ok: true, pending: needsApproval });
});
