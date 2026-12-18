// Learner uploads an external CE certificate (Gravity Forms "certificate upload" replacement).
import { db } from '@/lib/db';
import { addExternal, saveUpload } from '@/lib/external';
import { handler, ok, fail, apiUser } from '@/lib/api';
import { checkExternal } from '@/lib/ce';
import { sydDate } from '@/lib/util';

export const GET = handler(async () => {
  const u = await apiUser();
  return ok({ entries: await db.externalCe.findMany({ where: { userId: u.id }, orderBy: { date: 'desc' } }) });
});
export const POST = handler(async (req: Request) => {
  const u = await apiUser();
  const f = await req.formData();
  const x = { title: String(f.get('title') || ''), venue: String(f.get('venue') || ''), date: String(f.get('date') || ''), hours: Number(f.get('hours')) };
  const bad = checkExternal(x, sydDate());
  if (bad) return fail(422, bad); // check the fields before saving the file, so no orphan files are left
  const file = f.get('file');
  const saved = await saveUpload(file as File);
  const e = await addExternal(u.id, x, saved, 'upload');
  return ok({ entry: e });
});
