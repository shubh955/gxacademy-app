// External CE certificate files: private. Owner, their practice leader and admins can open them.
import path from 'node:path';
import fs from 'node:fs/promises';
import { db } from '@/lib/db';
import { UPLOAD_DIR } from '@/lib/external';
import { canView } from '@/lib/permissions';
import { handler, fail, apiUser, paramId } from '@/lib/api';

const TYPES: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg' };
export const GET = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const u = await apiUser();
  const e = await db.externalCe.findUnique({ where: { id: paramId((await ctx.params).id) } });
  if (!e || !e.filePath) return fail(404, 'File not found.');
  const leader = u.isLeader && u.practice && (await db.practiceMember.findFirst({ where: { practiceId: u.practice.id, userId: e.userId } }));
  if (e.userId !== u.id && !leader && !canView(u.role, 'external')) return fail(403, 'You cannot open this file.');
  const data = await fs.readFile(path.join(UPLOAD_DIR, path.basename(e.filePath))).catch(() => null);
  if (!data) return fail(404, 'File not found.');
  const ext = e.filePath.split('.').pop() || 'pdf';
  return new Response(data, { headers: { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Content-Disposition': `inline; filename="${e.fileName || 'certificate.' + ext}"`, 'Cache-Control': 'private, no-store' } });
});
