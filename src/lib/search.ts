// One search for courses, journals, insights and webinars (8.14).
// Matches title, summary, tags, speakers and categories, and allows small spelling mistakes.
import { listCourses } from './catalog';
import { db } from './db';
import { lev, TYPE_LABELS, eventUrl } from './util';

export type SearchHit = { kind: string; type: string; typeLabel: string; title: string; url: string; image: string; summary: string; score: number };

function scoreText(words: string[], fields: { text: string; weight: number }[]) {
  let score = 0;
  for (const w of words) {
    let best = 0;
    for (const f of fields) {
      const t = f.text.toLowerCase();
      if (t.includes(w)) { best = Math.max(best, f.weight * 2); continue; }
      if (w.length >= 4) {
        const tokens = t.split(/[^a-z0-9]+/).filter(Boolean);
        if (tokens.some(tok => lev(w, tok) <= (w.length >= 7 ? 2 : 1))) best = Math.max(best, f.weight);
      }
    }
    if (!best) return 0; // every word must match somewhere
    score += best;
  }
  return score;
}

export async function search(q: string, opts: { types?: string[]; limit?: number } = {}): Promise<SearchHit[]> {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(w => w.length > 1).slice(0, 8);
  if (!words.length) return [];
  const courses = await listCourses(opts.types?.length ? { types: opts.types } : {});
  const hits: SearchHit[] = [];
  for (const c of courses) {
    const s = scoreText(words, [
      { text: c.title, weight: 5 }, { text: c.tags.join(' '), weight: 3 }, { text: c.speakers.map(x => x.name).join(' '), weight: 3 },
      { text: c.categories.map(x => x.name).join(' ') + ' ' + c.topic, weight: 2 }, { text: c.summary, weight: 1 },
    ]);
    if (s) hits.push({ kind: 'course', type: c.type, typeLabel: TYPE_LABELS[c.type], title: c.title, url: c.url, image: c.image, summary: c.summary, score: s });
  }
  if (!opts.types?.length || opts.types.includes('webinar')) {
    const webinars = await db.webinar.findMany({ where: { deletedAt: null, status: 'published' }, include: { speaker: true } });
    for (const w of webinars) {
      const s = scoreText(words, [{ text: w.title, weight: 5 }, { text: w.speaker?.name || '', weight: 3 }, { text: w.summary, weight: 1 }]);
      if (s) hits.push({ kind: 'webinar', type: 'webinar', typeLabel: 'Live Webinar', title: w.title, url: eventUrl(w.slug), image: w.image, summary: w.summary, score: s });
    }
  }
  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, opts.limit || 50);
}
