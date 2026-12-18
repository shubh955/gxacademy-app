// Admin › Users: list/search and create.
import { z } from 'zod';
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { canAssignRole } from '@/lib/permissions';
import { hashPassword, randomToken } from '@/lib/password';
import { createToken } from '@/lib/auth';
import { sendEmail } from '@/lib/email';
import { userScope, practiceInScope, isScoped } from '@/lib/admin/scope';
import { UserCreate } from '@/lib/admin/schemas';

export const GET = handler(async (req: Request) => {
  const u = await apiAdmin('users');
  const q = new URL(req.url).searchParams.get('q')?.trim() || '';
  const words = q.split(/\s+/).filter(Boolean).slice(0, 4);
  const rows = await db.user.findMany({
    where: { deletedAt: null, ...userScope(u), AND: words.map(w => ({ OR: [{ displayName: { contains: w } }, { email: { contains: w.toLowerCase() } }] })) },
    orderBy: { lastName: 'asc' }, take: q ? 10 : 1000,
  });
  return ok({ users: rows.map(r => ({ id: r.id, name: r.displayName, email: r.email, role: r.role, status: r.status })) });
});

export const POST = handler(async (req: Request) => {
  const u = await apiAdmin('users', true);
  const b = await body(req, UserCreate);
  if (!canAssignRole(u.role, b.role)) throw new ApiError(403, 'Your role cannot create this kind of account.', { role: 'Not allowed for your role' });
  if (await db.user.findUnique({ where: { email: b.email } })) throw new ApiError(422, 'An account with this email already exists.', { email: 'Already registered' });
  if (b.passwordMode === 'set' && (!b.password || b.password.length < 8 || !/[0-9]/.test(b.password) || !/[A-Za-z]/.test(b.password)))
    throw new ApiError(422, 'Please check the password.', { password: 'At least 8 characters with a letter and a number' });
  const practiceId = b.practiceId ? Number(b.practiceId) : null;
  if (isScoped(u) && !practiceId) throw new ApiError(422, 'Please choose a GreenCross practice.', { practiceId: 'Required for your role' });
  if (practiceId) await practiceInScope(u, practiceId).catch(() => { throw new ApiError(422, 'Choose one of your practices.', { practiceId: 'Not one of your practices' }); });
  const user = await db.user.create({ data: {
    email: b.email, firstName: b.firstName, lastName: b.lastName,
    displayName: b.displayName || `${b.profession === 'vet' ? 'Dr ' : ''}${b.firstName} ${b.lastName}`,
    phone: b.phone, jobTitle: b.jobTitle, profession: b.profession, city: b.city, country: b.country, role: b.role, status: 'active',
    passwordHash: hashPassword(b.passwordMode === 'set' ? b.password! : randomToken(18)),
  } });
  if (practiceId) await db.practiceMember.create({ data: { practiceId, userId: user.id } });
  if (b.passwordMode === 'email') {
    const token = await createToken(user.id, 'invite', 7 * 24 * 60);
    await sendEmail(user.email, 'set_password', { name: user.firstName, link: (process.env.APP_URL || 'http://localhost:3000') + '/set-password?token=' + token });
  }
  const { passwordHash: _ph, ...safe } = user;
  await audit(u, 'create', 'user', user.id, `Created user ${user.displayName} (${user.role})`, undefined, { ...safe, practiceId });
  return ok({ user: { id: user.id } }, 201);
});
