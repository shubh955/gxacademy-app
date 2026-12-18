import { runPartner, VACADEMY } from '@/lib/partner';

type C = { params: Promise<{ action: string }> };
export const GET = async (req: Request, ctx: C) => runPartner(VACADEMY, 'vacademy/v1', (await ctx.params).action, req);
export const POST = async (req: Request, ctx: C) => runPartner(VACADEMY, 'vacademy/v1', (await ctx.params).action, req);
