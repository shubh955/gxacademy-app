import { spawn } from 'node:child_process';
import { handler, ok, fail } from '@/lib/api';

// Demo only: reload the sample data (runs prisma/seed.ts). Everyone is logged out.
export const POST = handler(async () => {
  if (process.env.DEMO_MODE !== 'true') return fail(404, 'Not found');
  const code = await new Promise<number>(resolve => {
    const p = spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'prisma/seed.ts'], { cwd: process.cwd(), stdio: 'ignore' });
    p.on('exit', c => resolve(c ?? 1));
    p.on('error', () => resolve(1));
  });
  return code === 0 ? ok() : fail(500, 'The seed script failed. Run "npm run db:reset" in a terminal.');
});
