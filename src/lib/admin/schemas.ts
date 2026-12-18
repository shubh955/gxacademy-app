// Zod schemas for admin forms. Messages are shown next to the field.
import { z } from 'zod';
import { sydDate } from '@/lib/util';

const req = (max = 120) => z.string().trim().min(1, 'Required').max(max, `At most ${max} characters`);
const opt = (max = 255) => z.string().trim().max(max, `At most ${max} characters`).default('');
const slug = z.string().trim().max(90).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lower-case letters, numbers and dashes only').or(z.literal(''));
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date format YYYY-MM-DD');
const localDt = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, 'Choose a date and time');
const path = z.string().trim().max(255).refine(v => v === '' || v.startsWith('/') || /^https?:\/\//.test(v), 'Start with / or https://');

export const ROLES = ['weq_admin', 'vet_admin', 'gx_admin', 'subscriber'] as const;
export const PROFESSIONS = ['vet', 'nurse', 'tech', 'student', 'other'] as const;
export const COURSE_TYPES = ['lecture', 'procedure', 'pathway', 'journal', 'blog', 'podcast', 'wfy', 'purrspective'] as const;
export const IDEAL_FOR = ['Veterinarians', 'Vet Nurses/Technicians', 'Both'] as const;

export const UserCreate = z.object({
  firstName: req(60), lastName: req(60), displayName: opt(120), email: z.string().trim().toLowerCase().email('Enter a valid email'),
  phone: opt(30), jobTitle: opt(80), profession: z.enum(PROFESSIONS).default('vet'), city: opt(80), country: z.string().trim().max(60).default('Australia'),
  role: z.enum(ROLES).default('subscriber'), practiceId: z.union([z.number(), z.string()]).optional().nullable(),
  passwordMode: z.enum(['set', 'email']).default('email'), password: z.string().max(200).optional(),
});
export const UserUpdate = z.object({
  firstName: req(60), lastName: req(60), displayName: req(120), email: z.string().trim().toLowerCase().email('Enter a valid email'),
  phone: opt(30), jobTitle: opt(80), profession: z.enum(PROFESSIONS), city: opt(80), country: opt(60),
  role: z.enum(ROLES), status: z.enum(['active', 'pending', 'blocked']),
  subscriptionStatus: z.enum(['active', 'expiring', 'expired', 'payment_failed', 'cancelled']),
}).partial();

export const Correction = z.object({
  title: z.string().trim().min(3, 'Required').max(120).default('CE correction'),
  structured: z.coerce.number().min(-100).max(100).default(0),
  unstructured: z.coerce.number().min(-100).max(100).default(0),
  reason: z.string().trim().min(3, 'Please give a reason').max(500),
  earnedOn: ymd.default(() => sydDate()).refine(d => d <= sydDate(), 'Cannot be in the future'),
}).refine(x => x.structured !== 0 || x.unstructured !== 0, { message: 'Enter some points (use a minus sign to take points away)', path: ['structured'] });

export const PracticeS = z.object({
  name: req(120), brand: req(40).default('GreenCross'), state: opt(10), seats: z.coerce.number().int().min(0, 'Cannot be negative').max(10000),
  subscriptionStatus: z.enum(['active', 'expiring', 'expired', 'payment_failed', 'cancelled']).default('active'), ltvId: opt(40),
});

export const ItemS = z.object({
  id: z.number().int().optional(),
  title: req(200), slug: slug.default(''),
  videoProvider: z.enum(['file', 'vimeo']).default('file'), videoUrl: opt(500), vimeoId: z.string().trim().max(30).regex(/^\d*$/, 'Numbers only').default(''),
  durationMinutes: z.coerce.number().min(0, 'Cannot be negative').max(1440),
  body: z.string().max(100000).default(''),
});
export const CourseS = z.object({
  title: req(200), slug: slug.default(''), type: z.enum(COURSE_TYPES), status: z.enum(['draft', 'published']),
  series: opt(120), summary: opt(1000), body: z.string().max(200000).default(''), image: opt(300),
  idealFor: z.enum(IDEAL_FOR), topic: opt(80), year: z.coerce.number().int().min(2000).max(2100), tags: opt(500),
  audioUrl: opt(500), externalQuizUrl: opt(500), featured: z.boolean().default(false),
  categoryIds: z.array(z.number().int()).default([]), speakerIds: z.array(z.number().int()).default([]),
  items: z.array(ItemS).max(100).default([]),
});

export const CategoryS = z.object({ name: req(80), slug: slug.default(''), kind: z.enum(['section', 'topic', 'journal', 'insight']).default('topic') });
export const SpeakerS = z.object({ name: req(120), credentials: opt(200), role: opt(120), bio: z.string().max(5000).default(''), photo: opt(300) });

export const AnswerS = z.object({ id: z.number().int().optional(), text: req(500), correct: z.boolean().default(false) });
export const QuestionS = z.object({
  id: z.number().int().optional(), text: req(1000), kind: z.enum(['single', 'multiple']).default('single'), explanation: z.string().max(2000).default(''),
  answers: z.array(AnswerS).min(2, 'Add at least two answers').max(10),
});
export const QuizS = z.object({
  title: req(200), passMark: z.coerce.number().int().min(1, '1 to 100').max(100, '1 to 100'), attemptsAllowed: z.coerce.number().int().min(0).max(100),
  passMessage: opt(500), failMessage: opt(500), itemId: z.number().int().nullable().optional(),
  questions: z.array(QuestionS).max(100),
}).superRefine((q, ctx) => {
  q.questions.forEach((x, i) => {
    const n = x.answers.filter(a => a.correct).length;
    if (n === 0) ctx.addIssue({ code: 'custom', path: ['questions', i, 'answers'], message: 'Mark the correct answer' });
    if (x.kind === 'single' && n > 1) ctx.addIssue({ code: 'custom', path: ['questions', i, 'answers'], message: 'A single-choice question can have only one correct answer' });
  });
});
export const QuizCreate = z.object({ courseId: z.coerce.number().int().positive('Choose a course'), itemId: z.coerce.number().int().positive().nullable().optional(), title: req(200) });

export const WebinarS = z.object({
  title: req(200), slug: slug.default(''), summary: opt(2000), image: opt(300), provider: opt(80), idealFor: z.enum(IDEAL_FOR).default('Both'),
  startsAt: localDt, durationMin: z.coerce.number().int().min(5, 'At least 5 minutes').max(600), points: z.coerce.number().min(0).max(20),
  lectureNo: z.coerce.number().int().min(1).max(100), liveCourseId: z.coerce.number().int().positive().nullable().optional(),
  speakerId: z.coerce.number().int().positive().nullable().optional(), bigmarkerId: opt(80), joinUrl: z.string().trim().max(500).refine(v => !v || /^https:\/\//.test(v), 'Use an https:// address').default(''),
  status: z.enum(['draft', 'published']),
});
export const LiveCourseS = z.object({
  title: req(200), slug: slug.default(''), summary: opt(2000), image: opt(300), provider: opt(80), idealFor: z.enum(IDEAL_FOR).default('Both'),
  startsAt: localDt, endsAt: localDt, points: z.coerce.number().min(0).max(100), status: z.enum(['draft', 'published']),
});
export const AttendanceS = z.object({ userId: z.coerce.number().int().positive('Choose a user'), minutes: z.coerce.number().int().min(0).max(600).default(60) });

export const ExternalS = z.object({
  userId: z.coerce.number().int().positive('Choose a user'), title: req(200), venue: req(200), date: ymd, hours: z.coerce.number().positive('More than 0').max(40, 'At most 40'),
});

export const PageS = z.object({ slug: slug.refine(v => v !== '', 'Required'), title: req(200), body: z.string().max(200000).default(''), seoTitle: opt(120), seoDescription: opt(300), status: z.enum(['draft', 'published']) });
export const MenuS = z.object({
  menu: z.enum(['main', 'user', 'footer']).default('main'), label: req(80), url: path.refine(v => v !== '', 'Required'),
  parentId: z.coerce.number().int().positive().nullable().optional(), sortOrder: z.coerce.number().int().min(0).max(999).default(0), roles: opt(200),
});
export const RedirectS = z.object({
  fromPath: z.string().trim().min(2, 'Required').max(255).regex(/^\/[^\s?#]*$/, 'Start with / and leave out ?query'),
  toPath: path.refine(v => v !== '', 'Required'), code: z.coerce.number().refine(v => v === 301 || v === 302, 'Choose 301 or 302'), active: z.boolean().default(true),
});
export const PopupS = z.object({ title: req(120), body: z.string().trim().min(1, 'Required').max(5000), showOn: path.refine(v => v !== '', 'Required'), active: z.boolean().default(false) });
export const BadgeS = z.object({ name: req(80), description: req(300), icon: req(20), threshold: z.coerce.number().min(0.5).max(1000) });
export const SettingS = z.object({ key: z.string().min(1), value: z.string().max(500) });
