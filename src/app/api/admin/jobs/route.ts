// "Run now" for background jobs (Admin › Connections).
import { z } from 'zod';
import { handler, body, ok, apiAdmin } from '@/lib/api';
import { audit } from '@/lib/audit';
import { runJob, JOBS } from '@/lib/admin/jobs';

export const POST = handler(async (req: Request) => {
  const u = await apiAdmin('connections', true);
  const b = await body(req, z.object({ job: z.enum(Object.keys(JOBS) as [string, ...string[]]) }));
  const r = await runJob(b.job);
  await audit(u, 'run', 'job', b.job, `Ran job ${b.job}: ${r.message}`);
  return ok({ status: r.status, message: r.message });
});
