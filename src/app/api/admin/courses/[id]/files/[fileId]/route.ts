import path from 'node:path';
import fs from 'node:fs/promises';
import { db } from '@/lib/db';
import { handler, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';

export const DELETE = handler(async (_req: Request, ctx: { params: Promise<{ id: string; fileId: string }> }) => {
  const u = await apiAdmin('courses', true);
  const p = await ctx.params;
  const id = paramId(p.id), fileId = paramId(p.fileId);
  const f = await db.courseFile.findFirst({ where: { id: fileId, courseId: id } });
  if (!f) throw new ApiError(404, 'File not found.');
  await db.courseFile.delete({ where: { id: fileId } });
  // Remove the file from disk when nothing else points at it.
  if (!(await db.courseFile.count({ where: { path: f.path } }))) await fs.unlink(path.join(process.cwd(), 'storage', 'files', path.basename(f.path))).catch(() => null);
  await audit(u, 'delete', 'course_file', fileId, `Removed file "${f.title}" from course ${id}`, f);
  return ok();
});
