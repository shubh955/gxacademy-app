'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { IconUser, IconCal, IconStar } from '../icons';

export type Slide = { bg: string; title: string; who: string; when: string; points: string; url: string };
export default function HomeHero({ slides }: { slides: Slide[] }) {
  const [cur, setCur] = useState(0);
  useEffect(() => { const t = setInterval(() => setCur(c => (c + 1) % slides.length), 6500); return () => clearInterval(t); }, [slides.length]);
  const go = (d: number) => setCur(c => (c + d + slides.length) % slides.length);
  return (
    <section className="hero" id="hero">
      {slides.map((s, i) => (
        <div key={i} className={'slide' + (i === cur ? ' on' : '')} style={{ backgroundImage: `url('${s.bg}')` }}>
          <div className="cnt"><h1>{s.title}</h1>
            <div className="meta"><div><IconUser /> {s.who}</div><div><IconCal /> {s.when}</div><div><IconStar /> {s.points}</div></div>
            <Link className="btn btn-gold btn-lg" href={s.url}>Learn More</Link>
          </div>
        </div>
      ))}
      <button className="arrow l" onClick={() => go(-1)} aria-label="Previous">‹</button>
      <button className="arrow r" onClick={() => go(1)} aria-label="Next">›</button>
      <div className="bars">{slides.map((_, i) => <button key={i} className={i === cur ? 'on' : ''} onClick={() => setCur(i)} aria-label={'Slide ' + (i + 1)} />)}</div>
    </section>
  );
}
