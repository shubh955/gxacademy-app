// Small shared helpers. Safe to import on server and client.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** YYYY-MM-DD of an instant in Australia/Sydney time. */
export function sydDate(d: Date | string = new Date()): string {
  return sydParts(d).date;
}
export function sydParts(d: Date | string) {
  const f = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  const p: Record<string, string> = {};
  f.formatToParts(new Date(d)).forEach(x => { p[x.type] = x.value; });
  return { date: `${p.year}-${p.month.padStart(2, '0')}-${p.day.padStart(2, '0')}`, time: `${p.hour === '24' ? '00' : p.hour}:${p.minute}` };
}
export function sydTzName(d: Date | string) {
  const p = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', timeZoneName: 'short' }).formatToParts(new Date(d));
  return (p.find(x => x.type === 'timeZoneName')?.value || 'AET').replace('GMT+11', 'AEDT').replace('GMT+10', 'AEST');
}
/** "December 15, 2026" from YYYY-MM-DD or a Date (Sydney). */
export function fmtDate(s?: string | Date | null): string {
  if (!s) return '';
  const iso = s instanceof Date ? sydDate(s) : String(s).slice(0, 10);
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}
/** 15/12/2026 */
export function fmtShort(s?: string | Date | null): string {
  if (!s) return '';
  const iso = s instanceof Date ? sydDate(s) : String(s).slice(0, 10);
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
export function fmtDateTime(d?: Date | string | null): string {
  if (!d) return '';
  const p = sydParts(d);
  return `${fmtShort(p.date)} ${p.time}`;
}
export function pts(n: number): string {
  const r = Math.round((n || 0) * 100) / 100;
  return r % 1 === 0 ? r.toFixed(0) : String(r);
}
export function mins(seconds: number): string {
  const m = Math.round(seconds / 60);
  const h = Math.floor(m / 60), r = m % 60;
  return h ? `${h}h ${String(r).padStart(2, '0')}m` : `${r} min`;
}
export function initials(n: string): string {
  return String(n || '?').replace(/^Dr\s+/, '').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
}
export function slugify(s: string): string {
  return String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90) || 'item';
}
export function csv(rows: (string | number | null | undefined)[][]): string {
  return '\ufeff' + rows.map(r => r.map(v => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\r\n');
}
/** Edit distance, used for "small spelling mistakes" in search. */
export function lev(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d: number[][] = [];
  for (let i = 0; i <= a.length; i++) d[i] = [i];
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
export function escapeHtml(s: string): string {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

export const TYPE_LABELS: Record<string, string> = {
  lecture: 'Lecture', procedure: 'Procedural Video', pathway: 'Learning Pathway', journal: 'Journal', blog: 'Blog',
  podcast: 'Podcast', wfy: 'Watched For You', purrspective: 'Vet Purrspectives', webinar: 'Live Webinar', external: 'External CE', correction: 'Correction',
};
export const ROLE_NAMES: Record<string, string> = {
  weq_admin: 'WEQ Admin', vet_admin: 'Vet Admin', gx_admin: 'GreenCross Admin', subscriber: 'Subscriber',
};
export const READING_TYPES = ['journal', 'blog', 'podcast', 'wfy', 'purrspective'];
export const VIDEO_TYPES = ['lecture', 'procedure', 'pathway'];
export const isReading = (t: string) => READING_TYPES.includes(t);
export const isVideoType = (t: string) => VIDEO_TYPES.includes(t);

export function courseUrl(c: { type: string; slug: string }): string {
  switch (c.type) {
    case 'journal': return '/journal_library/' + c.slug;
    case 'blog': return '/blog/' + c.slug;
    case 'podcast': return '/podcast/' + c.slug;
    case 'wfy': return '/watched-for-you/' + c.slug;
    case 'purrspective': return '/vet-purrspectives/' + c.slug;
    default: return '/lectures/' + c.slug;
  }
}
export const itemUrl = (courseType: string, itemSlug: string) => (courseType === 'pathway' ? '/topic/' : '/lessons/') + itemSlug;
export const quizUrl = (slug: string) => '/quizzes/' + slug;
export const eventUrl = (slug: string) => '/events/' + slug;
