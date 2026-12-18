// Join a live webinar. In the real build attendance comes from BigMarker after the event;
// the demo records it when the learner joins and stays (the "Finish webinar" button).
import { z } from 'zod';
import { db } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { recordAttendance, webinarStatus } from '@/lib/webinars';
import { handler, body, ok, fail, apiUser, paramId } from '@/lib/api';

export const POST = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiUser();
  const id = paramId((await ctx.params).id);
  const b = await body(req, z.object({ minutes: z.number().int().min(1).max(600).default(60) }));
  const w = await db.webinar.findUnique({ where: { id } });
  if (!w || w.deletedAt) return fail(404, 'Webinar not found.');
  if (webinarStatus(w, await getSetting('live_override_webinar')) !== 'live') return fail(409, 'This webinar is not live right now.');
  const r = await recordAttendance(u.id, id, b.minutes, 'join');
  return ok({ ok: true, award: r.alreadyRecorded ? null : r.award, certificate: r.certificate });
});
