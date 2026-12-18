// CE points rules (section 8.7 of the technical document).
// Pure functions: facts in, points out. No database access, so they are easy to test.
import { isReading } from './util';

export const RULE_VERSION = 'gx-2026.1';
export const REPORT_FROM = '2026-07-01';
export const EXCLUDED_ROLES = ['weq_admin', 'vet_admin', 'gx_admin'];

/** Fixed minutes for reading/listening content, as in the current code. */
export const FIXED_MINUTES: Record<string, number> = { journal: 15, blog: 10, wfy: 5, podcast: 30, purrspective: 10 };

/** Whole hours, plus leftover minutes: 0-29 adds 0, 30-45 adds 0.5, 46-59 adds 1. Under 30 minutes gives 0. */
export function pointsFromLength(seconds: number): number {
  if (seconds < 1800) return 0;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (minutes >= 46) return hours + 1;
  if (minutes >= 30) return hours + 0.5;
  return hours;
}

export interface CourseFacts {
  type: string;
  itemSeconds: number[]; // official length of each lesson/topic
  hasQuiz: boolean; // course or any lesson has a quiz
}
export interface CePoints { structured: number; unstructured: number; seconds: number; rule: string }

export function pointsForCourse(c: CourseFacts): CePoints {
  if (isReading(c.type)) {
    const seconds = (FIXED_MINUTES[c.type] || 0) * 60;
    if (c.type === 'podcast') return { structured: 0, unstructured: 0.5, seconds, rule: 'Podcast: fixed 30 min, 0.5 unstructured' };
    return { structured: 0, unstructured: 0, seconds, rule: `Fixed ${FIXED_MINUTES[c.type]} min: no points` };
  }
  const seconds = c.itemSeconds.reduce((s, x) => s + x, 0);
  if (c.type === 'pathway') return { structured: c.itemSeconds.length, unstructured: 0, seconds, rule: '1 structured point per topic' };
  // Lecture with no length found counts as 1 hour; procedure counts as 0 (current code).
  const len = seconds > 0 ? seconds : (c.type === 'lecture' ? 3600 : 0);
  const p = pointsFromLength(len);
  return c.hasQuiz
    ? { structured: p, unstructured: 0, seconds: len, rule: 'By length, with quiz: structured' }
    : { structured: 0, unstructured: p, seconds: len, rule: 'By length, no quiz: unstructured' };
}

export function pointsLabel(p: CePoints): string {
  const one = (n: number) => (Math.round(n * 100) / 100) + '';
  if (p.structured) return `${one(p.structured)} Structured CPD Point${p.structured === 1 ? '' : 's'}`;
  if (p.unstructured) return `${one(p.unstructured)} Unstructured CPD Point${p.unstructured === 1 ? '' : 's'}`;
  return 'No CPD points';
}

/** CE year label for a YYYY-MM-DD date. The year runs 1 July to 30 June: 2026-08-01 -> "2026-27". */
export function ceYearOf(date: string): string {
  const [y, m] = String(date).slice(0, 10).split('-').map(Number);
  const s = m >= 7 ? y : y - 1;
  return `${s}-${String(s + 1).slice(2)}`;
}
export function ceYearRange(label: string) {
  const s = Number(label.slice(0, 4));
  return { from: `${s}-07-01`, to: `${s + 1}-06-30` };
}
export const ceYearDisplay = (label: string) => label.replace('-', '–');

export const WEBINAR_RULE = 'Live webinar: 1 structured point';
export const EXTERNAL_RULE = 'External CE: approved hours, structured';

export interface AwardLike { sourceType: string; structured: number; unstructured: number }
/** Totals for the dashboard. Total Points counts structured points only. */
export function totals(awards: AwardLike[]) {
  const sum = (f: (a: AwardLike) => boolean, k: 'structured' | 'unstructured') => awards.filter(f).reduce((s, a) => s + (a[k] || 0), 0);
  const academy = (a: AwardLike) => a.sourceType === 'course' || a.sourceType === 'correction';
  const academyS = sum(academy, 'structured');
  const academyU = sum(academy, 'unstructured');
  const live = sum(a => a.sourceType === 'webinar', 'structured');
  const events = sum(a => a.sourceType === 'external', 'structured');
  return { academyS, academyU, live, events, total: academyS + live + events };
}

/** External CE entry checks (8.10): refuses unlikely years and future dates. */
export function checkExternal(x: { title?: string; venue?: string; date?: string; hours?: number }, today: string): string | null {
  if (!x.title?.trim() || !x.venue?.trim() || !x.date || !(Number(x.hours) > 0)) return 'Please fill in every field.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return 'Please enter the date as YYYY-MM-DD.';
  const yr = Number(x.date.slice(0, 4));
  if (yr < 2000 || x.date > today) return 'Please check the date. It must be a real date that is not in the future.';
  if (Number(x.hours) > 40) return 'Credit hours look too high. Please check the number.';
  return null;
}

// ---- watch ranges (fractions 0..1 of the video). Only ranges really played count. ----
export type Range = [number, number];
export function mergeRanges(rs: Range[]): Range[] {
  const a = rs.filter(r => Array.isArray(r) && r[1] > r[0]).map(r => [Math.max(0, r[0]), Math.min(1, r[1])] as Range).sort((x, y) => x[0] - y[0]);
  const out: Range[] = [];
  for (const r of a) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1] + 0.002) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  }
  return out;
}
export const coverage = (rs: Range[]) => mergeRanges(rs).reduce((s, r) => s + (r[1] - r[0]), 0);
export const WATCH_DONE = 0.95;
