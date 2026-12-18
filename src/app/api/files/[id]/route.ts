// Lecture notes. Checks access, then sends the file and saves who downloaded it (Download Monitor replacement).
import path from 'node:path';
import fs from 'node:fs/promises';
import { db } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { handler, fail, apiUser, paramId } from '@/lib/api';

export const GET = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiUser();
  const f = await db.courseFile.findUnique({ where: { id: paramId((await ctx.params).id) }, include: { course: true } });
  if (!f || f.course.deletedAt || (f.course.status !== 'published' && !u.isAdmin)) return fail(404, 'File not found.');
  const full = path.join(process.cwd(), 'storage', 'files', path.basename(f.path));
  const data = await fs.readFile(full).catch(() => null);
  if (!data) return fail(404, 'File not found.');
  await db.downloadLog.create({ data: { userId: u.id, fileId: f.id } });
  await logActivity(u.id, 'download', 'file', f.id);
  return new Response(data, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${path.basename(f.path)}"`, 'Cache-Control': 'private, no-store' } });
});
