// Settings for the simple admin tables that use the CRUD factory.
import { db } from '@/lib/db';
import { slugify } from '@/lib/util';
import { ApiError } from '@/lib/errors';
import type { CrudConfig } from './crud';
import { sanitizeHtml } from './html';
import { sydLocalToDate } from './time';
import { CategoryS, SpeakerS, MenuS, RedirectS, PopupS, BadgeS, LiveCourseS, PageS } from './schemas';

export const categories: CrudConfig = {
  model: 'category', area: 'courses', entity: 'category', schema: CategoryS, orderBy: [{ kind: 'asc' }, { name: 'asc' }],
  prepare: (d, id) => ({ ...d, ...(d.name !== undefined && (d.slug === '' || (id === undefined && !d.slug)) ? { slug: slugify(d.name) } : {}) }),
};
export const speakers: CrudConfig = {
  model: 'speaker', area: 'courses', entity: 'speaker', schema: SpeakerS, orderBy: { name: 'asc' },
  prepare: d => ({ ...d, ...(d.bio !== undefined ? { bio: sanitizeHtml(d.bio) } : {}) }),
};
export const menus: CrudConfig = {
  model: 'menuItem', area: 'pages', entity: 'menu_item', schema: MenuS, orderBy: [{ menu: 'asc' }, { sortOrder: 'asc' }],
  prepare: async (d, id) => {
    if (d.parentId) {
      if (d.parentId === id) throw new ApiError(422, 'An item cannot be its own parent.', { parentId: 'Choose another parent' });
      const p = await db.menuItem.findUnique({ where: { id: d.parentId } });
      if (!p) throw new ApiError(422, 'Parent not found.', { parentId: 'Not found' });
      if (p.parentId) throw new ApiError(422, 'Menus have two levels only.', { parentId: 'Choose a top-level item' });
    }
    return d;
  },
  beforeDelete: async r => { await db.menuItem.updateMany({ where: { parentId: r.id }, data: { parentId: null } }); },
};
export const redirects: CrudConfig = {
  model: 'redirect', area: 'pages', entity: 'redirect', schema: RedirectS, orderBy: { fromPath: 'asc' }, label: r => `${r.fromPath} → ${r.toPath}`,
  prepare: d => {
    if (d.fromPath) d.fromPath = d.fromPath.replace(/\/+$/, '') || '/';
    if (d.fromPath && d.toPath && d.fromPath === d.toPath) throw new ApiError(422, 'A redirect cannot point to itself.', { toPath: 'Same as From' });
    return d;
  },
};
export const popups: CrudConfig = {
  model: 'popup', area: 'pages', entity: 'popup', schema: PopupS,
  prepare: d => ({ ...d, ...(d.body !== undefined ? { body: sanitizeHtml(d.body) } : {}) }),
};
export const badges: CrudConfig = { model: 'badge', area: 'rules', entity: 'badge', schema: BadgeS, noCreate: true, noDelete: true };
export const pages: CrudConfig = {
  model: 'page', area: 'pages', entity: 'page', schema: PageS, orderBy: { title: 'asc' }, noDelete: true, // public pages read these by slug; hide with status 'draft'
  prepare: d => ({ ...d, ...(d.body !== undefined ? { body: sanitizeHtml(d.body) } : {}) }),
};
export const liveCourses: CrudConfig = {
  model: 'liveCourse', area: 'webinars', entity: 'live_course', schema: LiveCourseS, orderBy: { startsAt: 'desc' },
  prepare: async (d, id) => {
    const out: Record<string, any> = { ...d };
    if (d.title !== undefined && (d.slug === '' || (id === undefined && !d.slug))) out.slug = slugify(d.title);
    if (out.slug) {
      const other = await db.liveCourse.findUnique({ where: { slug: out.slug } });
      if (other && other.id !== id) throw new ApiError(422, 'This slug is already used.', { slug: 'Already used' });
    }
    if (d.provider === '') out.provider = 'VetEducation';
    if (d.startsAt !== undefined) out.startsAt = sydLocalToDate(d.startsAt);
    if (d.endsAt !== undefined) out.endsAt = sydLocalToDate(d.endsAt);
    if (out.startsAt && out.endsAt && out.endsAt < out.startsAt) throw new ApiError(422, 'The end must be after the start.', { endsAt: 'Before the start' });
    return out;
  },
};
