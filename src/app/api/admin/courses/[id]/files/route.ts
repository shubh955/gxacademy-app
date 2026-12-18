// Lecture notes: upload a PDF (checked by content, max 10 MB) to private storage.
import path from 'node:path';
import fs from 'node:fs/promises';
import { db } from '@/lib/db';
import { handler, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';

const DIR = path.join(process.cwd(), 'storage', 'files');
const MAX = 10 * 1024 * 1024;

export const POST = handler(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiAdmin('courses', true);
  const id = paramId((await ctx.params).id);
  const c = await db.course.findUnique({ where: { id }, include: { files: true } });
  if (!c) throw new ApiError(404, 'Course not found.');
  const f = await req.formData().catch(() => null);
  const file = f?.get('file') as File | null;
  const title = String(f?.get('title') || '').trim().slice(0, 120) || 'Lecture notes';
  if (!file || typeof file === 'string' || !file.size) throw new ApiError(422, 'Please choose a PDF file.', { file: 'Required' });
  if (file.size > MAX) throw new ApiError(422, 'The file is larger than 10 MB.', { file: 'Larger than 10 MB' });
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.subarray(0, 4).toString('latin1') !== '%PDF') throw new ApiError(422, 'Only PDF files can be uploaded.', { file: 'Not a PDF' });
  await fs.mkdir(DIR, { recursive: true });
  let n = c.files.length + 1, name = '';
  for (;; n++) { name = `${c.slug}-notes-${n}.pdf`; if (!(await fs.stat(path.join(DIR, name)).catch(() => null))) break; }
  await fs.writeFile(path.join(DIR, name), buf);
  const row = await db.courseFile.create({ data: { courseId: id, title, path: name, sortOrder: c.files.length } });
  await audit(u, 'create', 'course_file', row.id, `Uploaded "${title}" to "${c.title}"`, undefined, row);
  return ok({ file: row }, 201);
});
