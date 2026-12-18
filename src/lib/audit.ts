import { db } from './db';

/** Every admin save writes here (section 9). */
export async function audit(actor: { id: number; displayName: string } | null, action: string, entity: string, entityId: string | number, summary: string, before?: unknown, after?: unknown) {
  await db.auditLog.create({
    data: {
      userId: actor?.id ?? null, userName: actor?.displayName ?? 'system', action, entity, entityId: String(entityId), summary,
      before: before === undefined ? '' : JSON.stringify(before).slice(0, 20000),
      after: after === undefined ? '' : JSON.stringify(after).slice(0, 20000),
    },
  });
}
