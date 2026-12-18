// Add attendance by hand (gives the CE award and certificate, once).
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { recordAttendance } from '@/lib/webinars';
import { AttendanceS } from '@/lib/admin/schemas';

export const POST = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('webinars', true);
  const id = paramId((await ctx.params).id);
  const b = await body(req, AttendanceS);
  const user = await db.user.findFirst({ where: { id: b.userId, deletedAt: null } });
  if (!user) throw new ApiError(422, 'User not found.', { userId: 'Not found' });
  const r = await recordAttendance(user.id, id, b.minutes, 'admin');
  if (r.alreadyRecorded) throw new ApiError(422, `${user.displayName} is already on the attendance list.`, { userId: 'Already recorded' });
  await audit(u, 'create', 'webinar_attendance', `${id}:${user.id}`, `Added ${user.displayName} to webinar ${id} attendance (${b.minutes} min)`, undefined, { award: r.award?.id, certificate: r.certificate?.number });
  return ok({ ok: true, certificate: r.certificate?.number }, 201);
});
