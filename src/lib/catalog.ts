// Catalogue: courses, lessons/topics, quizzes, speakers, categories.
import { db } from './db';
import { pointsForCourse, pointsLabel, type CePoints } from './ce';
import { courseUrl, itemUrl, quizUrl } from './util';

export const courseInclude = {
  items: { orderBy: { sortOrder: 'asc' as const }, include: { quizzes: { select: { id: true, slug: true, title: true } } } },
  categories: { include: { category: true } },
  speakers: { include: { speaker: true }, orderBy: { sortOrder: 'asc' as const } },
  files: { orderBy: { sortOrder: 'asc' as const }, select: { id: true, title: true } },
  quizzes: { select: { id: true, slug: true, title: true, itemId: true } },
};

export type ItemVM = {
  id: number; slug: string; title: string; kind: string; durationSeconds: number; videoProvider: string; videoUrl: string; vimeoId: string; body: string;
  quiz: { id: number; slug: string; title: string } | null; url: string;
};
export type CourseVM = {
  id: number; slug: string; type: string; title: string; series: string; summary: string; body: string; image: string; idealFor: string;
  topic: string; year: number; tags: string[]; categories: { name: string; slug: string; kind: string }[];
  speakers: { id: number; name: string; credentials: string; role: string; bio: string; photo: string }[];
  items: ItemVM[]; quiz: { id: number; slug: string; title: string } | null; hasQuiz: boolean; files: { id: number; title: string }[];
  audioUrl: string; externalQuizUrl: string; status: string; featured: boolean; publishedAt: Date; ce: CePoints; ceLabel: string; url: string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toVM(c: any): CourseVM {
  const items: ItemVM[] = c.items.map((i: any) => ({
    id: i.id, slug: i.slug, title: i.title, kind: i.kind, durationSeconds: i.durationSeconds, videoProvider: i.videoProvider, videoUrl: i.videoUrl,
    vimeoId: i.vimeoId, body: i.body, quiz: i.quizzes[0] ? { id: i.quizzes[0].id, slug: i.quizzes[0].slug, title: i.quizzes[0].title } : null,
    url: itemUrl(c.type, i.slug),
  }));
  const cq = c.quizzes.find((q: any) => !q.itemId);
  const hasQuiz = !!cq || items.some(i => i.quiz);
  const ce = pointsForCourse({ type: c.type, itemSeconds: items.map(i => i.durationSeconds), hasQuiz });
  return {
    id: c.id, slug: c.slug, type: c.type, title: c.title, series: c.series, summary: c.summary, body: c.body, image: c.image, idealFor: c.idealFor,
    topic: c.topic, year: c.year, tags: c.tags ? c.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
    categories: c.categories.map((x: any) => ({ name: x.category.name, slug: x.category.slug, kind: x.category.kind })),
    speakers: c.speakers.map((s: any) => ({ id: s.speaker.id, name: s.speaker.name, credentials: s.speaker.credentials, role: s.speaker.role, bio: s.speaker.bio, photo: s.speaker.photo })),
    items, quiz: cq ? { id: cq.id, slug: cq.slug, title: cq.title } : null, hasQuiz, files: c.files,
    audioUrl: c.audioUrl, externalQuizUrl: c.externalQuizUrl, status: c.status, featured: c.featured, publishedAt: c.publishedAt,
    ce, ceLabel: pointsLabel(ce), url: courseUrl(c),
  };
}

export interface CourseFilter {
  types?: string[]; category?: string; topic?: string; idealFor?: string; year?: string; q?: string; ids?: number[]; includeDrafts?: boolean; sort?: 'new' | 'title';
}

export async function listCourses(f: CourseFilter = {}): Promise<CourseVM[]> {
  const where: any = { deletedAt: null };
  if (!f.includeDrafts) where.status = 'published';
  if (f.types?.length) where.type = { in: f.types };
  if (f.ids) where.id = { in: f.ids };
  if (f.category) where.categories = { some: { category: { slug: f.category } } };
  if (f.topic) where.topic = f.topic;
  if (f.idealFor) where.idealFor = f.idealFor === 'Both' ? 'Both' : { in: [f.idealFor, 'Both'] };
  if (f.year) where.year = Number(f.year);
  const rows = await db.course.findMany({
    where, include: courseInclude,
    orderBy: f.sort === 'title' ? [{ title: 'asc' }] : [{ sortOrder: 'asc' }, { publishedAt: 'desc' }],
  });
  let list = rows.map(toVM);
  if (f.q) {
    const q = f.q.toLowerCase();
    list = list.filter(c => [c.title, c.summary, c.tags.join(' '), c.speakers.map(s => s.name).join(' ')].join(' ').toLowerCase().includes(q));
  }
  return list;
}

export async function getCourseBySlug(slug: string, includeDrafts = false) {
  const c = await db.course.findUnique({ where: { slug }, include: courseInclude });
  if (!c || c.deletedAt || (!includeDrafts && c.status !== 'published')) return null;
  return toVM(c);
}
export async function getCourseById(id: number) {
  const c = await db.course.findUnique({ where: { id }, include: courseInclude });
  return c && !c.deletedAt ? toVM(c) : null;
}
export async function getItemBySlug(slug: string, includeDrafts = false) {
  const it = await db.courseItem.findUnique({ where: { slug }, select: { courseId: true, id: true } });
  if (!it) return null;
  const course = await getCourseById(it.courseId);
  if (!course || (!includeDrafts && course.status !== 'published')) return null;
  const index = course.items.findIndex(i => i.id === it.id);
  return { course, item: course.items[index], index };
}

export async function getQuizBySlug(slug: string) {
  const q = await db.quiz.findUnique({
    where: { slug },
    include: { questions: { orderBy: { sortOrder: 'asc' }, include: { answers: { orderBy: { sortOrder: 'asc' } } } } },
  });
  if (!q) return null;
  const course = await getCourseById(q.courseId);
  if (!course) return null;
  const item = q.itemId ? course.items.find(i => i.id === q.itemId) || null : null;
  return { quiz: q, course, item, url: quizUrl(q.slug) };
}

export async function categoriesOf(kind: string) {
  return db.category.findMany({ where: { kind }, orderBy: { name: 'asc' } });
}
