// External CE (8.10): upload, admin entry, CSV import, approve, reject.
import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { db } from './db';
import { checkExternal, EXTERNAL_RULE } from './ce';
import { addAward, checkBadges } from './learning';
import { getSetting } from './settings';
import { logActivity } from './activity';
import { sendEmail } from './email';
import { sydDate } from './util';
import { ApiError } from './errors';

export const UPLOAD_DIR = path.join(process.cwd(), 'storage', 'uploads');
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, { ext: string; magic: number[] }> = {
  'application/pdf': { ext: 'pdf', magic: [0x25, 0x50, 0x44, 0x46] },
  'image/png': { ext: 'png', magic: [0x89, 0x50, 0x4e, 0x47] },
  'image/jpeg': { ext: 'jpg', magic: [0xff, 0xd8, 0xff] },
};

/** Saves a private upload after checking type (by content, not just name) and size. */
export async function saveUpload(file: File) {
  if (!file || !file.size) throw new ApiError(422, 'Please attach your certificate.');
  if (file.size > MAX_BYTES) throw new ApiError(422, 'The file is larger than 5 MB.');
  const t = TYPES[file.type];
  const buf = Buffer.from(await file.arrayBuffer());
  if (!t || !t.magic.every((b, i) => buf[i] === b)) throw new ApiError(422, 'Please upload a PDF, JPG or PNG file.');
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const name = crypto.randomUUID() + '.' + t.ext;
  await fs.writeFile(path.join(UPLOAD_DIR, name), buf);
  return { filePath: name, fileName: file.name.replace(/[^\w.\- ]/g, '_').slice(0, 120) };
}

export async function addExternal(userId: number, x: { title: string; venue: string; date: string; hours: number }, file: { filePath: string; fileName: string } | null, source: 'upload' | 'admin' | 'csv', actorId?: number) {
  const err = checkExternal(x, sydDate());
  if (err) throw new ApiError(422, err);
  const auto = source !== 'upload' || (await getSetting('external_ce_auto_approve')) === 'true';
  const e = await db.externalCe.create({ data: { userId, title: x.title.trim(), venue: x.venue.trim(), date: x.date, hours: Number(x.hours), source, status: 'pending', ...(file || {}) } });
  await logActivity(userId, 'external', 'external', e.id);
  if (auto) await approveExternal(e.id, actorId ?? null, false);
  return db.externalCe.findUnique({ where: { id: e.id } });
}

export async function approveExternal(id: number, actorId: number | null, notify = true) {
  const e = await db.externalCe.findUnique({ where: { id }, include: { user: true } });
  if (!e) throw new ApiError(404, 'Entry not found.');
  if (e.status === 'approved') return e;
  await db.externalCe.update({ where: { id }, data: { status: 'approved', reviewedById: actorId, reviewedAt: new Date() } });
  // Only approved entries create a CE award.
  await addAward({ userId: e.userId, sourceType: 'external', sourceId: String(e.id), contentType: 'external', title: e.title,
    structured: e.hours, unstructured: 0, durationSeconds: Math.round(e.hours * 3600), rule: EXTERNAL_RULE, earnedOn: e.date, createdById: actorId });
  await checkBadges(e.userId);
  if (notify) await sendEmail(e.user.email, 'external_ce_decision', { name: e.user.firstName, title: e.title, status: 'approved' });
  return e;
}

export async function rejectExternal(id: number, actorId: number, note: string) {
  const e = await db.externalCe.findUnique({ where: { id }, include: { user: true } });
  if (!e) throw new ApiError(404, 'Entry not found.');
  if (e.status === 'approved') {
    // Undo the award by removing it; the audit log keeps the history.
    await db.ceAward.deleteMany({ where: { userId: e.userId, sourceType: 'external', sourceId: String(e.id) } });
  }
  await db.externalCe.update({ where: { id }, data: { status: 'rejected', note, reviewedById: actorId, reviewedAt: new Date() } });
  await sendEmail(e.user.email, 'external_ce_decision', { name: e.user.firstName, title: e.title, status: 'rejected', note });
}

/** CSV import preview: email,title,date,venue,hours. Nothing is saved here. */
export async function previewCsv(text: string) {
  const lines = text.replace(/^\ufeff/, '').split(/\r?\n/).filter(l => l.trim());
  const parse = (l: string) => {
    const out: string[] = []; let cur = '', q = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur); return out.map(s => s.trim());
  };
  const head = parse(lines[0] || '').map(h => h.toLowerCase());
  const idx = (k: string) => head.indexOf(k);
  if (['email', 'title', 'date', 'venue', 'hours'].some(k => idx(k) < 0)) throw new ApiError(422, 'The first row must be: email,title,date,venue,hours');
  const today = sydDate();
  const seen = new Set<string>();
  const rows = [];
  for (let n = 1; n < lines.length; n++) {
    const c = parse(lines[n]);
    const r = { line: n + 1, email: (c[idx('email')] || '').toLowerCase(), title: c[idx('title')] || '', date: c[idx('date')] || '', venue: c[idx('venue')] || '', hours: Number(c[idx('hours')]), error: '' as string, userId: 0, userName: '' };
    const u = r.email ? await db.user.findUnique({ where: { email: r.email } }) : null;
    const key = `${r.email}|${r.title.toLowerCase()}|${r.date}`;
    r.error = checkExternal(r, today) || '';
    if (!r.error && !u) r.error = 'Unknown email address.';
    if (!r.error && seen.has(key)) r.error = 'Duplicate row in this file.';
    if (!r.error && u && (await db.externalCe.findFirst({ where: { userId: u.id, title: r.title, date: r.date } }))) r.error = 'Already recorded for this user.';
    if (u) { r.userId = u.id; r.userName = u.displayName; }
    seen.add(key);
    rows.push(r);
  }
  return rows;
}
