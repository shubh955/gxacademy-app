import { requireUser } from '@/lib/auth';
import { listWebinars, webinarVM } from '@/lib/webinars';
import { Banner, EventCard } from '@/components/ui';

export const metadata = { title: 'Upcoming Webinars' };
export default async function Page() {
  await requireUser('/upcoming-webinars');
  const list = await listWebinars();
  const up = list.filter(w => w.state !== 'past').map(webinarVM);
  const past = list.filter(w => w.state === 'past').sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime()).map(webinarVM);
  return (<>
    <Banner title="Upcoming Live Events" sub="Join live webinars and earn 1 structured CPD point for each one you attend." crumbs={[['Home', '/'], ['Upcoming Events'], ['Webinars']]} />
    <section className="block gray"><div className="wrap">
      <h2>Upcoming</h2>
      {up.length ? <div className="grid g3">{up.map(e => <EventCard key={e.slug} e={e} />)}</div> : <div className="empty">No upcoming webinars.</div>}
      <h2 className="mt3">Recent webinars</h2>
      <div className="grid g3">{past.map(e => <EventCard key={e.slug} e={e} />)}</div>
      <div className="note">Times are shown in Sydney time. Each event page also shows the time in your own time zone.</div>
    </div></section>
  </>);
}
