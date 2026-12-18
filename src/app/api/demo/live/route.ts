import { z } from 'zod';
import { setSetting } from '@/lib/settings';
import { handler, body, ok, fail, apiUser } from '@/lib/api';

// Demo only: show a webinar as "live now" so joining can be shown at any time.
export const POST = handler(async (req: Request) => {
  if (process.env.DEMO_MODE !== 'true') return fail(404, 'Not found');
  await apiUser();
  const { webinarId } = await body(req, z.object({ webinarId: z.number().int().nullable() }));
  await setSetting('live_override_webinar', webinarId ? String(webinarId) : '');
  return ok();
});
