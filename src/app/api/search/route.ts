import { search } from '@/lib/search';
import { handler, ok, apiUser } from '@/lib/api';

export const GET = handler(async (req: Request) => {
  await apiUser();
  const u = new URL(req.url);
  const types = (u.searchParams.get('types') || '').split(',').filter(Boolean);
  const results = await search(u.searchParams.get('q') || '', { types, limit: Number(u.searchParams.get('limit')) || 50 });
  return ok({ results });
});
