// CSV import of external CE (email,title,date,venue,hours). First a preview; then only valid rows are saved.
import { z } from 'zod';
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin } from '@/lib/api';
import { audit } from '@/lib/audit';
import { addExternal, previewCsv } from '@/lib/external';
import { userScope } from '@/lib/admin/scope';

const S = z.object({ text: z.string().min(1, 'Paste or choose a CSV file').max(1_000_000, 'File too large (1 MB)'), commit: z.boolean().default(false) });

export const POST = handler(async (req: Request) => {
  const u = await apiAdmin('external', true);
  const b = await body(req, S);
  const rows = await previewCsv(b.text);
  // Scoped admins may only import for users in their scope.
  const allowed = new Set((await db.user.findMany({ where: { id: { in: rows.map(r => r.userId).filter(Boolean) }, ...userScope(u, 'external') }, select: { id: true } })).map(x => x.id));
  for (const r of rows) if (!r.error && !allowed.has(r.userId)) r.error = 'This user is not in your practices.';
  if (!b.commit) return ok({ rows, valid: rows.filter(r => !r.error).length });
  let saved = 0;
  for (const r of rows.filter(x => !x.error)) {
    try { await addExternal(r.userId, { title: r.title, venue: r.venue, date: r.date, hours: r.hours }, null, 'csv', u.id); saved++; }
    catch (e) { r.error = e instanceof Error ? e.message : 'Not saved'; }
  }
  await audit(u, 'import', 'external_ce', '', `Imported ${saved} external CE row(s) from CSV (${rows.length - saved} skipped)`);
  return ok({ rows, saved });
});
