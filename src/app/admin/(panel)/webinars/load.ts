import { db } from '@/lib/db';
import { imageChoices } from '@/lib/admin/images';

export async function webinarOptions() {
  const [speakers, liveCourses, images] = await Promise.all([
    db.speaker.findMany({ orderBy: { name: 'asc' } }),
    db.liveCourse.findMany({ orderBy: { startsAt: 'desc' } }),
    imageChoices(),
  ]);
  return {
    speakers: speakers.map(s => ({ value: String(s.id), label: s.name })),
    liveCourses: liveCourses.map(l => ({ value: String(l.id), label: l.title })),
    images,
  };
}
