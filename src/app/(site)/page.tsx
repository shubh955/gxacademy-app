import Link from 'next/link';
import { listCourses } from '@/lib/catalog';
import { listWebinars, listLiveCourses, webinarVM, liveCourseVM } from '@/lib/webinars';
import { getCurrentUser } from '@/lib/auth';
import { statusMap } from '@/lib/learning';
import { db } from '@/lib/db';
import { CourseCard, EventCard } from '@/components/ui';
import HomeHero, { type Slide } from '@/components/site/HomeHero';
import PillTabs from '@/components/site/PillTabs';

export const dynamic = 'force-dynamic';

const SLIDES: Slide[] = [
  { bg: '/assets/img/hero-procedures.webp', title: 'Focus on Procedures', who: 'Veterinarian', when: 'December 15-16, 2026 · January 20, 2027', points: '3 Structured CPD Points', url: '/events/focus-on-procedures-2026' },
  { bg: '/assets/img/connect26.webp', title: 'Connect26 Highlights', who: 'Veterinarians & Vet Nurses', when: 'Greencross Clinical Conference 2026', points: 'Structured CPD Points with every quiz', url: '/connect26-highlights' },
  { bg: '/assets/img/course-vncon.webp', title: 'VNCON 2026', who: 'Vet Nurses / Technicians', when: 'March 14-15, 2027', points: '8 Structured CPD Points', url: '/events/vncon-2026' },
];

export default async function Home() {
  const [all, webinars, liveCourses, u] = await Promise.all([listCourses(), listWebinars(), listLiveCourses(), getCurrentUser()]);
  const st = u ? await statusMap(u.id, all.map(c => c.id)) : {};
  const popup = await db.popup.findFirst({ where: { active: true, showOn: '/' } });
  const by = (f: (c: typeof all[number]) => boolean) => all.filter(f);
  const inCat = (slug: string) => by(c => c.categories.some(x => x.slug === slug));
  const card = (c: typeof all[number]) => <CourseCard key={c.id} c={c} status={st[c.id]} />;
  // Upcoming first, then the most recent past webinars, so the row is never empty.
  const up = webinars.filter(w => w.state !== 'past');
  const past = webinars.filter(w => w.state === 'past').sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
  const events = [...up, ...past].map(webinarVM);
  const upcomingTab = [...up.map(webinarVM), ...liveCourses.map(liveCourseVM).filter(e => e.state !== 'past')];
  const tabs = [
    { label: 'Connect26 Highlights', url: '/connect26-highlights', content: inCat('connect26-highlights').map(card) },
    { label: 'Lecture Library', url: '/lecture-categories', content: inCat('lecture-library').map(card) },
    { label: 'Journal Library', url: '/journal-library', content: by(c => c.type === 'journal').map(card) },
    { label: 'Procedural Videos', url: '/procedural-videos', content: by(c => c.type === 'procedure').map(card) },
    { label: 'Upcoming Events', url: '/upcoming-webinars', content: upcomingTab.map(e => <EventCard key={e.kind + e.slug} e={e} />) },
    { label: 'On-Demand Courses', url: '/learning-pathways', content: by(c => c.type === 'pathway').map(card) },
    { label: 'Insights', url: '/scientia', content: by(c => ['wfy', 'blog', 'podcast'].includes(c.type)).map(card) },
  ];
  const cw = u ? all.filter(c => st[c.id]?.started && !st[c.id]?.completed) : [];
  const insights = ['wfy', 'blog', 'podcast'].map(t => all.find(c => c.type === t)).filter(Boolean);
  return (<>
    <HomeHero slides={SLIDES} />
    {popup && <div className="wrap" style={{ marginTop: 18 }}><div className="alert alert-info"><b>{popup.title}.</b> {popup.body}</div></div>}
    <section className="latest"><div className="panel"><h2>Latest CPD:</h2><PillTabs tabs={tabs} /></div></section>
    {cw.length > 0 && (
      <section className="block" style={{ paddingTop: 20 }}><div className="wrap"><h2 className="sec-title">Continue Watching</h2>
        <div className="grid g3">{cw.slice(0, 3).map(card)}</div>
        <div className="center"><Link className="view-all" href="/continue-watching">View all ›</Link></div></div></section>
    )}
    <section className="block gray"><div className="wrap"><h2 className="sec-title">Upcoming Live Events</h2>
      <div className="grid g3">{events.slice(0, 3).map(e => <EventCard key={e.slug} e={e} />)}</div>
      <div className="center"><Link className="view-all" href="/upcoming-webinars">View all Upcoming Live Events ›</Link></div></div></section>
    <section className="block"><div className="wrap"><h2 className="sec-title">Procedural Videos</h2>
      <div className="grid g3">{by(c => c.type === 'procedure').slice(0, 3).map(c => <CourseCard key={c.id} c={c} status={st[c.id]} noType />)}</div>
      <div className="center"><Link className="view-all" href="/procedural-videos">View all Procedural Videos ›</Link></div></div></section>
    <section className="block gray"><div className="wrap"><h2 className="sec-title">On-Demand Courses</h2>
      <div className="grid g2">{by(c => c.type === 'pathway').slice(0, 2).map(c => <CourseCard key={c.id} c={c} status={st[c.id]} noType />)}</div>
      <div className="center"><Link className="view-all" href="/learning-pathways">View all On-Demand Courses ›</Link></div></div></section>
    <section className="block"><div className="wrap"><h2 className="sec-title">Insights</h2>
      <div className="grid g3">{insights.map(card)}</div>
      <div className="center"><Link className="view-all" href="/scientia">View all Insights ›</Link></div></div></section>
  </>);
}
