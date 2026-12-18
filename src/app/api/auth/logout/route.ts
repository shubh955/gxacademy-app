import { logout } from '@/lib/auth';
import { handler, ok } from '@/lib/api';

export const POST = handler(async () => { await logout(); return ok({ ok: true, redirect: '/' }); });
