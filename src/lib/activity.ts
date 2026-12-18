import { db } from './db';

export async function logActivity(userId: number, type: string, refType = '', refId: string | number = '', meta: object = {}) {
  await db.activityEvent.create({ data: { userId, type, refType, refId: String(refId), meta: JSON.stringify(meta) } });
}
