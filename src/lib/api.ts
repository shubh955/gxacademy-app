// Helpers for API route handlers.
import { NextResponse } from 'next/server';
import type { ZodSchema } from 'zod';
import { getCurrentUser } from './auth';
import { canView, canEdit, type Area } from './permissions';

import { ApiError } from './errors';
export { ApiError };
export const ok = (data: unknown = { ok: true }, init?: number) => NextResponse.json(data, { status: init ?? 200 });
export const fail = (status: number, error: string, details?: unknown) => NextResponse.json({ error, details }, { status });

/** Wrap a handler: turns thrown ApiError / Zod errors into JSON responses. */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try { return await fn(...args); }
    catch (e) {
      if (e instanceof ApiError) return fail(e.status, e.message, e.details);
      const err = e as { name?: string; issues?: { path: (string | number)[]; message: string }[] };
      if (err?.name === 'ZodError') return fail(422, 'Please check the highlighted fields.', Object.fromEntries((err.issues || []).map(i => [i.path.join('.'), i.message])));
      console.error(e);
      return fail(500, 'Something went wrong. Please try again.');
    }
  };
}

export async function body<T>(req: Request, schema: ZodSchema<T>): Promise<T> {
  let json: unknown;
  try { json = await req.json(); } catch { throw new ApiError(400, 'Invalid JSON body.'); }
  return schema.parse(json);
}

export async function apiUser() {
  const u = await getCurrentUser();
  if (!u) throw new ApiError(401, 'Please log in.');
  return u;
}
export async function apiAdmin(area: Area, needEdit = false) {
  const u = await apiUser();
  if (!u.isAdmin || !canView(u.role, area)) throw new ApiError(403, 'You do not have access to this area.');
  if (needEdit && !canEdit(u.role, area)) throw new ApiError(403, 'Your role can view this area but not change it.');
  return u;
}
export const paramId = (v: string) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new ApiError(400, 'Invalid id.');
  return n;
};
