import { PrismaClient } from '@prisma/client';

// One Prisma client per server process (re-used across hot reloads in dev).
const g = globalThis as unknown as { __prisma?: PrismaClient };
export const db = g.__prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== 'production') g.__prisma = db;
