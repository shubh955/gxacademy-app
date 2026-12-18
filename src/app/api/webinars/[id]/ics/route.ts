import { db } from '@/lib/db';
import { handler, fail, paramId } from '@/lib/api';

const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const esc = (s: string) => s.replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');

export const GET = handler(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const w = await db.webinar.findUnique({ where: { id: paramId((await ctx.params).id) } });
  if (!w) return fail(404, 'Webinar not found.');
  const end = new Date(w.startsAt.getTime() + w.durationMin * 60000);
  const url = `${process.env.APP_URL || 'http://localhost:3000'}/events/${w.slug}`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GX Academy//CPD Library//EN', 'BEGIN:VEVENT', `UID:webinar-${w.id}@gxacademy`,
    `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(w.startsAt)}`, `DTEND:${fmt(end)}`, `SUMMARY:${esc(w.title)}`,
    `DESCRIPTION:${esc(w.summary + '\n\nJoin from: ' + url)}`, `URL:${url}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return new Response(ics, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="${w.slug}.ics"` } });
});
