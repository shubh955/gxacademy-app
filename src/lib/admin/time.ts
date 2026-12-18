// Sydney local time <-> instant, for admin date-time inputs ("2026-12-18T19:30").
// Sydney is UTC+11 in summer (AEDT) and UTC+10 in winter (AEST); we try both offsets and keep
// the one that reads back as the same local time.
import { sydParts } from '@/lib/util';

export function dateToSydLocal(d?: Date | string | null): string {
  if (!d) return '';
  const p = sydParts(d);
  return `${p.date}T${p.time}`;
}

export function sydLocalToDate(local: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(local || ''));
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number) as unknown as number[];
  const want = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`;
  for (const off of [11, 10]) {
    const t = new Date(Date.UTC(y, mo - 1, d, h - off, mi));
    if (dateToSydLocal(t) === want) return t;
  }
  // A time that does not exist (clocks jump forward): use standard time.
  return new Date(Date.UTC(y, mo - 1, d, h - 10, mi));
}
