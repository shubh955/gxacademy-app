import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { getWebinarBySlug, webinarStatus, liveCourseState } from '@/lib/webinars';
import { initials, pts } from '@/lib/util';
import { evDate, evTime } from '@/components/ui';
import { IconCal, IconClock } from '@/components/icons';
import { Countdown, LocalTime, CalBox, JoinButton, PretendLive } from '@/components/events/EventClient';

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) {
  const { slug } = await params;
  const w = await db.webinar.findUnique({ where: { slug } }) || await db.liveCourse.findUnique({ where: { slug } });
  return { title: w?.title || 'Not found' };
}

export default async function EventPage({ params }: P) {
  const { slug } = await params;
  const u = await requireUser('/events/' + slug);
  const demo = process.env.DEMO_MODE === 'true';
  const w = await getWebinarBySlug(slug);
  if (w) {
    const att = await db.webinarAttendance.findUnique({ where: { webinarId_userId: { webinarId: w.id, userId: u.id } } });
    const cert = att ? await db.certificate.findUnique({ where: { userId_sourceType_sourceId: { userId: u.id, sourceType: 'webinar', sourceId: String(w.id) } } }) : null;
    const sp = w.speaker;
    const series = w.liveCourse?.title || 'Live webinar';
    let action: React.ReactNode;
    if (w.state === 'live') action = (
      <div className="live-box"><div className="row"><span className="live-dot" /><b style={{ color: '#e11d48' }}>LIVE NOW</b></div>
        <h3 className="mt1">The webinar has started</h3><p className="small">Join below. Your attendance is recorded and {pts(w.points)} structured CPD point is added.</p>
        {att ? <div className="alert alert-ok">You joined this webinar. Attendance recorded.</div> : <JoinButton webinarId={w.id} />}</div>
    );
    else if (w.state === 'past') action = (
      <div className="boxed"><h3>This event has ended</h3>
        {att ? <><div className="alert alert-ok mb2">You attended ({att.minutes} min). {pts(w.points)} structured CPD point was added.</div>{cert && <Link className="btn btn-navy" href={'/certificate/' + cert.number}>View certificate</Link>}</>
          : <p className="small muted">You did not attend this webinar. The recording will be added to the Lecture Library.</p>}</div>
    );
    else action = (
      <div className="boxed"><h3>Join on the day</h3><p className="small">The join button appears on this page 15 minutes before the start.</p>
        <p className="small muted">Your local time: <LocalTime iso={w.startsAt.toISOString()} /></p>
        {demo && <PretendLive webinarId={w.id} />}</div>
    );
    return (<>
      <section className="ev-hero"><div className="wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={w.image} alt="" />
        <div><span className="ev-tag">LIVE WEBINAR EVENT</span>{w.lectureNo ? <span className="ev-lec">🐾 Lecture {w.lectureNo}</span> : null}
          <div className="ev-series">{series}</div><h1>{w.title}</h1>
          <div className="ev-when"><span className="row" style={{ gap: 10 }}><IconCal /> {evDate(w.startsAt)}</span><span className="row" style={{ gap: 10 }}><IconClock /> {evTime(w.startsAt)}</span></div>
          <Countdown start={w.startsAt.toISOString()} state={w.state} />
        </div></div></section>
      <MemberBand what={series} />
      <div className="wrap ev-grid"><div><div className="about-box"><h2>About the webinar</h2><p>{w.summary}</p>
        <p className="center"><b>You will be able to join the live webinar directly from this page.</b></p>
        {sp && <><h3 className="mt2">Presenter</h3><div className="speaker"><span className="avatar md">{initials(sp.name)}</span><div><b>{sp.name}</b><span className="small muted">{sp.credentials}</span></div></div></>}
        <div className="stat-line"><span>Ideal for</span><b>{w.idealFor}</b></div><div className="stat-line"><span>CPD points</span><b>{pts(w.points)} Structured</b></div>
      </div></div>
      <aside><CalBox webinarId={w.id} />{action}</aside></div>
    </>);
  }

  const lc = await db.liveCourse.findUnique({ where: { slug }, include: { webinars: { where: { deletedAt: null }, orderBy: { startsAt: 'asc' } } } });
  if (!lc) notFound();
  const override = await getSetting('live_override_webinar');
  const attended = new Set((await db.webinarAttendance.findMany({ where: { userId: u.id, webinarId: { in: lc.webinars.map(x => x.id) } } })).map(a => a.webinarId));
  const state = liveCourseState(lc);
  return (<>
    <section className="ev-hero"><div className="wrap">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={lc.image} alt="" />
      <div><span className="ev-tag">LIVE COURSE</span>
        <div className="ev-series">{lc.provider} Live Course</div><h1>{lc.title}</h1>
        <div className="ev-when"><span className="row" style={{ gap: 10 }}><IconCal /> {evDate(lc.startsAt)} – {evDate(lc.endsAt)}</span><span className="row" style={{ gap: 10 }}><IconClock /> {evTime(lc.startsAt)}</span></div>
        <Countdown start={lc.startsAt.toISOString()} state={state} />
      </div></div></section>
    <MemberBand what={lc.title} />
    <div className="wrap ev-grid"><div><div className="about-box"><h2>About the course</h2><p>{lc.summary}</p>
      <div className="stat-line"><span>Ideal for</span><b>{lc.idealFor}</b></div><div className="stat-line"><span>CPD points</span><b>{pts(lc.points)} Structured</b></div>
    </div></div>
    <aside><div className="boxed"><h3>Sessions</h3><ul className="steps">
      {lc.webinars.length ? lc.webinars.map((s, i) => {
        const ss = webinarStatus(s, override);
        return (<li key={s.id}><span className={'st' + (attended.has(s.id) ? ' ok' : '')}>{attended.has(s.id) ? '✓' : i + 1}</span>
          <div className="nm"><Link href={'/events/' + s.slug}>{s.title}</Link><span className="small muted">{evDate(s.startsAt)} · {evTime(s.startsAt)}</span></div>
          {ss === 'past' ? <span className="badge b-gray">Ended</span> : ss === 'live' ? <span className="badge b-bad">Live</span> : <span className="badge b-navy">Upcoming</span>}</li>);
      }) : <li>Programme to be announced.</li>}
    </ul></div></aside></div>
  </>);
}

function MemberBand({ what }: { what: string }) {
  return (
    <section className="member-band"><div className="wrap">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/img/party.png" alt="" style={{ width: 56 }} />
      <div><b>As a Member, you&apos;re already in.</b>Every membership includes full access to {what}. No extra sign-up needed.</div><div className="paws">🐾🐾🐾</div>
    </div></section>
  );
}
