// Saving a course from the admin editor: details, categories, speakers and lessons/topics in one go.
import type { z } from 'zod';
import { db } from '@/lib/db';
import { slugify } from '@/lib/util';
import { ApiError } from '@/lib/errors';
import { sanitizeHtml } from './html';
import type { CourseS } from './schemas';

type CourseInput = z.infer<typeof CourseS>;

/** A slug that no other row uses. `taken` checks one candidate. */
export async function uniqueSlug(base: string, taken: (s: string) => Promise<boolean>, reserved: Set<string> = new Set()) {
  const root = slugify(base);
  for (let i = 1; i < 500; i++) {
    const s = i === 1 ? root : `${root}-${i}`;
    if (!reserved.has(s) && !(await taken(s))) return s;
  }
  throw new ApiError(422, 'Could not make a unique slug.');
}

export async function saveCourse(b: CourseInput, id?: number) {
  // Course slug: the editor may type one; it must be unique.
  let slug = b.slug || '';
  if (slug) {
    const other = await db.course.findUnique({ where: { slug } });
    if (other && other.id !== id) throw new ApiError(422, 'Another course already uses this slug.', { slug: 'Already used' });
  } else {
    slug = await uniqueSlug(b.title, async s => !!(await db.course.findFirst({ where: { slug: s, NOT: id ? { id } : undefined } })));
  }
  const [cats, spk] = await Promise.all([
    db.category.findMany({ where: { id: { in: b.categoryIds } }, select: { id: true } }),
    db.speaker.findMany({ where: { id: { in: b.speakerIds } }, select: { id: true } }),
  ]);
  if (cats.length !== new Set(b.categoryIds).size) throw new ApiError(422, 'Unknown category.', { categoryIds: 'Choose from the list' });
  if (spk.length !== new Set(b.speakerIds).size) throw new ApiError(422, 'Unknown speaker.', { speakerIds: 'Choose from the list' });

  // Lesson/topic slugs are unique across the site.
  const existing = id ? await db.courseItem.findMany({ where: { courseId: id } }) : [];
  const keepIds = new Set(b.items.filter(i => i.id).map(i => i.id!));
  for (const k of keepIds) if (!existing.some(e => e.id === k)) throw new ApiError(422, 'A lesson does not belong to this course.');
  const reserved = new Set<string>();
  const items: { id?: number; slug: string; data: Record<string, unknown> }[] = [];
  for (let n = 0; n < b.items.length; n++) {
    const it = b.items[n];
    let s = it.slug || '';
    if (s) {
      const other = await db.courseItem.findUnique({ where: { slug: s } });
      if ((other && other.id !== it.id) || reserved.has(s)) throw new ApiError(422, 'This lesson slug is already used.', { [`items.${n}.slug`]: 'Already used' });
    } else {
      s = await uniqueSlug(it.title, async c => !!(await db.courseItem.findFirst({ where: { slug: c, NOT: it.id ? { id: it.id } : undefined } })), reserved);
    }
    reserved.add(s);
    items.push({ id: it.id, slug: s, data: {
      title: it.title, slug: s, kind: b.type === 'pathway' ? 'topic' : 'lesson', videoProvider: it.videoProvider, videoUrl: it.videoUrl,
      vimeoId: it.vimeoId, durationSeconds: Math.round(it.durationMinutes * 60), body: sanitizeHtml(it.body), sortOrder: n,
    } });
  }

  const data = {
    title: b.title, slug, type: b.type, status: b.status, series: b.series, summary: b.summary, body: sanitizeHtml(b.body), image: b.image,
    idealFor: b.idealFor, topic: b.topic, year: b.year, tags: b.tags.split(',').map(t => t.trim()).filter(Boolean).join(', '),
    audioUrl: b.audioUrl, externalQuizUrl: b.externalQuizUrl, featured: b.featured,
  };
  return db.$transaction(async tx => {
    const c = id ? await tx.course.update({ where: { id }, data }) : await tx.course.create({ data });
    await tx.courseCategory.deleteMany({ where: { courseId: c.id } });
    if (b.categoryIds.length) await tx.courseCategory.createMany({ data: [...new Set(b.categoryIds)].map(categoryId => ({ courseId: c.id, categoryId })) });
    await tx.courseSpeaker.deleteMany({ where: { courseId: c.id } });
    if (b.speakerIds.length) await tx.courseSpeaker.createMany({ data: [...new Set(b.speakerIds)].map((speakerId, i) => ({ courseId: c.id, speakerId, sortOrder: i })) });
    // Removed lessons go (their progress rows go with them); kept ones are updated. Temporary
    // slugs first so that swapping slugs between two lessons does not hit the unique index.
    const removed = existing.filter(e => !keepIds.has(e.id)).map(e => e.id);
    if (removed.length) await tx.courseItem.deleteMany({ where: { id: { in: removed } } });
    for (const it of items) if (it.id) await tx.courseItem.update({ where: { id: it.id }, data: { slug: `tmp-${it.id}-${Date.now()}` } });
    for (const it of items) {
      if (it.id) await tx.courseItem.update({ where: { id: it.id }, data: it.data });
      else await tx.courseItem.create({ data: { ...(it.data as { title: string; slug: string }), courseId: c.id } });
    }
    return { course: c, removedItems: removed.length };
  });
}

/** Copy a course as a draft, with its lessons, categories, speakers and quizzes. */
export async function duplicateCourse(id: number) {
  const c = await db.course.findUnique({ where: { id }, include: { items: { orderBy: { sortOrder: 'asc' } }, categories: true, speakers: true, quizzes: { include: { questions: { include: { answers: true } } } } } });
  if (!c) throw new ApiError(404, 'Course not found.');
  const slug = await uniqueSlug(c.slug + '-copy', async s => !!(await db.course.findUnique({ where: { slug: s } })));
  const reserved = new Set<string>();
  const itemSlugs: string[] = [];
  for (const it of c.items) {
    const s = await uniqueSlug(it.slug + '-copy', async x => !!(await db.courseItem.findUnique({ where: { slug: x } })), reserved);
    reserved.add(s); itemSlugs.push(s);
  }
  const qReserved = new Set<string>();
  const quizSlugs: string[] = [];
  for (const q of c.quizzes) {
    const s = await uniqueSlug(q.slug + '-copy', async x => !!(await db.quiz.findUnique({ where: { slug: x } })), qReserved);
    qReserved.add(s); quizSlugs.push(s);
  }
  return db.$transaction(async tx => {
    const { id: _i, createdAt: _c, updatedAt: _u, deletedAt: _d, items, categories, speakers, quizzes, ...rest } = c;
    const n = await tx.course.create({ data: { ...rest, slug, title: c.title + ' (copy)', status: 'draft', featured: false, publishedAt: new Date() } });
    if (categories.length) await tx.courseCategory.createMany({ data: categories.map(x => ({ courseId: n.id, categoryId: x.categoryId })) });
    if (speakers.length) await tx.courseSpeaker.createMany({ data: speakers.map(x => ({ courseId: n.id, speakerId: x.speakerId, sortOrder: x.sortOrder })) });
    const itemMap = new Map<number, number>();
    for (let i = 0; i < items.length; i++) {
      const { id: oid, courseId: _ci, ...ir } = items[i];
      const ni = await tx.courseItem.create({ data: { ...ir, slug: itemSlugs[i], courseId: n.id } });
      itemMap.set(oid, ni.id);
    }
    for (let i = 0; i < quizzes.length; i++) {
      const { id: _q, courseId: _qc, itemId, questions, ...qr } = quizzes[i];
      const nq = await tx.quiz.create({ data: { ...qr, slug: quizSlugs[i], courseId: n.id, itemId: itemId ? itemMap.get(itemId) ?? null : null } });
      for (const q of questions) {
        await tx.question.create({ data: { quizId: nq.id, text: q.text, kind: q.kind, explanation: q.explanation, sortOrder: q.sortOrder,
          answers: { create: q.answers.map(a => ({ text: a.text, correct: a.correct, sortOrder: a.sortOrder })) } } });
      }
    }
    return n;
  });
}
