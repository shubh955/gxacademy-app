// Turning the webinar form into a database row.
import type { z } from 'zod';
import { db } from '@/lib/db';
import { ApiError } from '@/lib/errors';
import { uniqueSlug } from './courses';
import { sydLocalToDate } from './time';
import type { WebinarS } from './schemas';

export async function webinarData(b: z.infer<typeof WebinarS>, id?: number) {
  let slug = b.slug;
  if (slug) {
    const other = await db.webinar.findUnique({ where: { slug } });
    if (other && other.id !== id) throw new ApiError(422, 'Another webinar already uses this slug.', { slug: 'Already used' });
  } else slug = await uniqueSlug(b.title, async s => !!(await db.webinar.findFirst({ where: { slug: s, NOT: id ? { id } : undefined } })));
  if (b.liveCourseId && !(await db.liveCourse.findUnique({ where: { id: b.liveCourseId } }))) throw new ApiError(422, 'Live course not found.', { liveCourseId: 'Not found' });
  if (b.speakerId && !(await db.speaker.findUnique({ where: { id: b.speakerId } }))) throw new ApiError(422, 'Speaker not found.', { speakerId: 'Not found' });
  const startsAt = sydLocalToDate(b.startsAt);
  if (!startsAt) throw new ApiError(422, 'Choose a date and time.', { startsAt: 'Required' });
  return {
    title: b.title, slug, summary: b.summary, image: b.image, provider: b.provider || 'VetEducation', idealFor: b.idealFor, startsAt, durationMin: b.durationMin,
    points: b.points, lectureNo: b.lectureNo, liveCourseId: b.liveCourseId || null, speakerId: b.speakerId || null, bigmarkerId: b.bigmarkerId, joinUrl: b.joinUrl, status: b.status,
  };
}
