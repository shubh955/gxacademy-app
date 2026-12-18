// Partner API for Let's Talk Vet and the CRM (section 11). Same addresses and response shapes as the
// old site (/wp-json/crm/v1/* and /wp-json/vacademy/v1/*), but every request must send the secret key
// in the X-API-Key header, and every request is logged (Admin › Connections).
// Outside requests can never create or change an administrator.
import crypto from 'node:crypto';
import { z } from 'zod';
import { db } from './db';
import { hashPassword, randomToken } from './password';
import { createToken } from './auth';
import { sendEmail } from './email';
import { audit } from './audit';
import { ApiError } from './errors';
import { isAdminRole } from './permissions';

const APP = () => process.env.APP_URL || 'http://localhost:3000';

export function checkKey(req: Request) {
  const want = process.env.PARTNER_API_KEY || '';
  const got = req.headers.get('x-api-key') || '';
  const ok = !!want && got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
  if (!ok) throw new ApiError(401, 'Missing or wrong API key.');
}

async function findUser(p: { user_id?: number; email?: string }) {
  const u = p.user_id ? await db.user.findUnique({ where: { id: Number(p.user_id) } })
    : p.email ? await db.user.findUnique({ where: { email: String(p.email).trim().toLowerCase() } }) : null;
  if (!u || u.deletedAt) throw new ApiError(404, 'User not found.');
  return u;
}
const userOut = async (id: number) => {
  const u = await db.user.findUnique({ where: { id }, include: { memberships: true } });
  return u && { user_id: u.id, email: u.email, first_name: u.firstName, last_name: u.lastName, display_name: u.displayName, phone: u.phone, job_title: u.jobTitle,
    status: u.status, subscription_status: u.subscriptionStatus, groups: u.memberships.map(m => ({ group_id: m.practiceId, leader: m.isLeader })) };
};
const noAdmin = (u: { role: string }) => { if (isAdminRole(u.role)) throw new ApiError(403, 'Administrator accounts cannot be changed through the partner API.'); };

const UserIn = z.object({
  email: z.string().email(), first_name: z.string().min(1).max(60), last_name: z.string().min(1).max(60),
  phone: z.string().max(30).optional(), job_title: z.string().max(80).optional(), profession: z.enum(['vet', 'nurse', 'tech', 'student', 'other']).optional(),
  city: z.string().max(80).optional(), group_id: z.number().int().optional(), subscription_status: z.string().max(30).optional(), ltv_id: z.string().max(60).optional(),
});

type H = (p: Record<string, any>) => Promise<unknown>;
export const CRM: Record<string, { method: 'GET' | 'POST'; run: H }> = {
  user: { method: 'GET', run: async p => userOut((await findUser(p)).id) },
  'create-user': { method: 'POST', run: async p => {
    const b = UserIn.parse(p);
    const email = b.email.toLowerCase();
    if (await db.user.findUnique({ where: { email } })) throw new ApiError(409, 'A user with this email already exists.');
    const u = await db.user.create({ data: {
      email, passwordHash: hashPassword(randomToken(18)), firstName: b.first_name, lastName: b.last_name, displayName: `${b.first_name} ${b.last_name}`,
      phone: b.phone || '', jobTitle: b.job_title || '', profession: b.profession || 'other', city: b.city || '', role: 'subscriber', status: 'active',
      subscriptionStatus: b.subscription_status || 'active', ltvId: b.ltv_id || null,
    } });
    if (b.group_id) await db.practiceMember.create({ data: { practiceId: b.group_id, userId: u.id } });
    await audit(null, 'create', 'user', u.id, `Created by Let's Talk Vet: ${email}`);
    return { user_id: u.id };
  } },
  'edit-user': { method: 'POST', run: async p => {
    const u = await findUser(p); noAdmin(u);
    const b = UserIn.partial().parse(p);
    await db.user.update({ where: { id: u.id }, data: {
      ...(b.first_name ? { firstName: b.first_name } : {}), ...(b.last_name ? { lastName: b.last_name } : {}), ...(b.phone !== undefined ? { phone: b.phone } : {}),
      ...(b.job_title !== undefined ? { jobTitle: b.job_title } : {}), ...(b.city !== undefined ? { city: b.city } : {}),
      ...(b.subscription_status ? { subscriptionStatus: b.subscription_status } : {}), ...(b.email ? { email: b.email.toLowerCase() } : {}),
    } });
    await audit(null, 'update', 'user', u.id, "Updated by Let's Talk Vet");
    return userOut(u.id);
  } },
  'create-group': { method: 'POST', run: async p => {
    const b = z.object({ name: z.string().min(2).max(120), state: z.string().max(10).optional(), ltv_id: z.string().max(60).optional(), seats: z.number().int().optional() }).parse(p);
    const g = await db.practice.create({ data: { name: b.name, state: b.state || '', ltvId: b.ltv_id || null, seats: b.seats || 5 } });
    await audit(null, 'create', 'practice', g.id, `Created by Let's Talk Vet: ${b.name}`);
    return { group_id: g.id };
  } },
  'assign-group': { method: 'POST', run: async p => {
    const u = await findUser(p); const gid = Number(p.group_id);
    if (!(await db.practice.findUnique({ where: { id: gid } }))) throw new ApiError(404, 'Group not found.');
    await db.practiceMember.upsert({ where: { practiceId_userId: { practiceId: gid, userId: u.id } }, create: { practiceId: gid, userId: u.id }, update: {} });
    return { ok: true };
  } },
  'assign-group-leader': { method: 'POST', run: async p => {
    const u = await findUser(p); noAdmin(u); const gid = Number(p.group_id);
    if (!(await db.practice.findUnique({ where: { id: gid } }))) throw new ApiError(404, 'Group not found.');
    await db.practiceMember.upsert({ where: { practiceId_userId: { practiceId: gid, userId: u.id } }, create: { practiceId: gid, userId: u.id, isLeader: true }, update: { isLeader: true } });
    await audit(null, 'update', 'practice', gid, `Leader set by Let's Talk Vet: ${u.email}`);
    return { ok: true };
  } },
};

export const VACADEMY: Record<string, { method: 'GET' | 'POST'; run: H }> = {
  'generate-login-token': { method: 'POST', run: async p => {
    const u = await findUser(p); noAdmin(u);
    if (u.status !== 'active') throw new ApiError(409, 'User is not active.');
    const token = await createToken(u.id, 'login', 10);
    return { login_url: `${APP()}/auto-login?token=${token}`, expires_in: 600 };
  } },
  'send-credential-email': { method: 'POST', run: async p => {
    const u = await findUser(p); noAdmin(u);
    const token = await createToken(u.id, 'invite', 7 * 24 * 60);
    await sendEmail(u.email, 'set_password', { name: u.firstName, link: `${APP()}/set-password?token=${token}` });
    return { ok: true };
  } },
  'get-leader-group': { method: 'GET', run: async p => {
    const u = await findUser(p);
    const m = await db.practiceMember.findFirst({ where: { userId: u.id, isLeader: true }, include: { practice: true } });
    return m ? { group_id: m.practiceId, name: m.practice.name } : { group_id: null };
  } },
  'deactivate-user': { method: 'POST', run: async p => {
    const u = await findUser(p); noAdmin(u);
    await db.user.update({ where: { id: u.id }, data: { status: 'blocked' } });
    await db.session.updateMany({ where: { userId: u.id, endedAt: null }, data: { endedAt: new Date(), endReason: 'blocked' } });
    await audit(null, 'block', 'user', u.id, "Blocked by Let's Talk Vet");
    return { ok: true };
  } },
  'unblock-user': { method: 'POST', run: async p => {
    const u = await findUser(p); noAdmin(u);
    await db.user.update({ where: { id: u.id }, data: { status: 'active' } });
    await audit(null, 'unblock', 'user', u.id, "Unblocked by Let's Talk Vet");
    return { ok: true };
  } },
};

/** Runs one partner action with key check and logging. */
export async function runPartner(table: Record<string, { method: string; run: H }>, prefix: string, action: string, req: Request) {
  const endpoint = `${req.method} /wp-json/${prefix}/${action}`;
  let params: Record<string, any> = {};
  let status = 200, out: unknown;
  try {
    checkKey(req);
    const a = table[action];
    if (!a) throw new ApiError(404, 'Unknown endpoint.');
    if (a.method !== req.method) throw new ApiError(405, `Use ${a.method}.`);
    params = req.method === 'GET' ? Object.fromEntries(new URL(req.url).searchParams) : await req.json().catch(() => { throw new ApiError(400, 'Invalid JSON body.'); });
    out = await a.run(params);
  } catch (e) {
    const err = e as ApiError & { issues?: unknown };
    status = e instanceof ApiError ? e.status : err?.name === 'ZodError' ? 422 : 500;
    out = { error: status === 500 ? 'Server error.' : err.message, ...(err.issues ? { details: err.issues } : {}) };
    if (status === 500) console.error(e);
  }
  const safe = { ...params }; delete safe.password;
  await db.partnerRequest.create({ data: { direction: 'in', endpoint, status, ok: status < 300, request: JSON.stringify(safe).slice(0, 4000), response: JSON.stringify(out).replace(/token=[\w-]+/g, 'token=••••').slice(0, 4000) } });
  return Response.json(out, { status });
}
