'use client';
// Tracked video player (8.4). Records only the parts really played, as fractions of the video,
// and sends them to the server every few seconds. Skipping ahead leaves a gap that stays unwatched.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api, awardToast, toast } from '@/lib/client';

type Range = [number, number];
const merge = (rs: Range[]) => {
  const a = rs.filter(r => r[1] > r[0]).map(r => [Math.max(0, r[0]), Math.min(1, r[1])] as Range).sort((x, y) => x[0] - y[0]);
  const out: Range[] = [];
  for (const r of a) { const l = out[out.length - 1]; if (l && r[0] <= l[1] + 0.002) l[1] = Math.max(l[1], r[1]); else out.push([r[0], r[1]]); }
  return out;
};
const cover = (rs: Range[]) => merge(rs).reduce((s, r) => s + r[1] - r[0], 0);

export type PlayerProps = {
  itemId: number; provider: string; videoUrl: string; vimeoId: string; initialRanges: Range[]; initialPosition: number; initialDone: boolean;
  officialLength: string; doneAt: number; coursePercent: number;
  nav: { itemQuiz: { url: string; passed: boolean } | null; nextItemUrl: string | null; nextLabel: string; courseQuiz: { url: string; passed: boolean } | null; courseUrl: string; backLabel: string; prevUrl: string | null };
};

interface Source { time(): number; duration(): number; rate(): number; seek(t: number): void; on(ev: string, fn: () => void): void; destroy(): void }

function fileSource(v: HTMLVideoElement): Source {
  return { time: () => v.currentTime, duration: () => v.duration || 0, rate: () => v.playbackRate || 1, seek: t => { v.currentTime = t; },
    on: (ev, fn) => v.addEventListener(ev === 'ready' ? 'loadedmetadata' : ev, fn), destroy: () => { /* nothing */ } };
}
async function vimeoSource(el: HTMLDivElement, id: string): Promise<Source> {
  // Vimeo Player SDK (same player as the current site).
  if (!(window as any).Vimeo) await new Promise<void>((res, rej) => { const s = document.createElement('script'); s.src = 'https://player.vimeo.com/api/player.js'; s.onload = () => res(); s.onerror = rej; document.head.appendChild(s); });
  const p = new (window as any).Vimeo.Player(el, { id: Number(id) || id, responsive: true });
  let t = 0, d = 0, r = 1;
  p.on('timeupdate', (x: { seconds: number; duration: number }) => { t = x.seconds; d = x.duration; });
  p.on('playbackratechange', (x: { playbackRate: number }) => { r = x.playbackRate; });
  return { time: () => t, duration: () => d, rate: () => r, seek: s => p.setCurrentTime(s), destroy: () => p.destroy(),
    on: (ev, fn) => { if (ev === 'ready') p.ready().then(async () => { d = await p.getDuration(); fn(); }); else p.on(ev === 'seeking' ? 'seeked' : ev, fn); } };
}

export default function Player(props: PlayerProps) {
  const { nav } = props;
  const vref = useRef<HTMLVideoElement>(null);
  const vmref = useRef<HTMLDivElement>(null);
  const [ranges, setRanges] = useState<Range[]>(props.initialRanges);
  const [done, setDone] = useState(props.initialDone);
  const [pct, setPct] = useState(props.coursePercent);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let src: Source | null = null; let alive = true;
    let saved: Range[] = props.initialRanges.map(r => [...r] as Range);
    let pending: Range[] = []; let segStart: number | null = null; let last = 0; let sending = false;
    const D = () => src?.duration() || 0;
    const closeSeg = () => { if (segStart != null && D() && last > segStart) pending.push([segStart / D(), last / D()]); };
    const show = () => setRanges(merge([...saved, ...pending, ...(segStart != null && D() ? [[segStart / D(), last / D()] as Range] : [])]));
    async function flush() {
      if (!src || !D() || sending) return;
      closeSeg(); if (segStart != null) segStart = last;
      if (!pending.length) return;
      const send = merge(pending); pending = []; sending = true;
      try {
        const r = await api('/api/learning/heartbeat', { body: { itemId: props.itemId, ranges: send, position: Math.min(1, src.time() / D()), mediaSeconds: D() } });
        if (r.rejected) { setMsg(r.message); }
        else {
          saved = merge([...saved, ...send]);
          setPct(r.percent);
          if (r.itemDone && alive) setDone(prev => {
            if (!prev) { if (r.award) awardToast(r); else toast('Video complete', nav.itemQuiz || (!nav.nextItemUrl && nav.courseQuiz) ? 'Next step: the quiz.' : 'Your progress has been saved.'); }
            return true;
          });
        }
      } catch { pending = [...send, ...pending]; /* keep unsent parts and try again */ }
      finally { sending = false; if (alive) show(); }
    }
    (async () => {
      if (props.provider === 'vimeo' && props.vimeoId && vmref.current) src = await vimeoSource(vmref.current, props.vimeoId);
      else if (vref.current) src = fileSource(vref.current);
      if (!src || !alive) return;
      const s = src;
      s.on('ready', () => { if (props.initialPosition && props.initialPosition < 0.98) s.seek(props.initialPosition * D()); last = s.time(); show(); });
      s.on('play', () => { segStart = s.time(); last = s.time(); });
      s.on('timeupdate', () => {
        const t = s.time();
        if (segStart != null) {
          const d = t - last;
          if (d > 0 && d < 1.5 * Math.max(1, s.rate())) last = t; // normal playback
          else if (d !== 0) { closeSeg(); segStart = t; last = t; } // a jump: close the watched part
          show();
        }
      });
      s.on('seeking', () => { closeSeg(); segStart = vref.current?.paused ? null : s.time(); last = s.time(); });
      s.on('pause', () => { flush(); segStart = null; });
      s.on('ended', () => { flush(); segStart = null; });
    })();
    const timer = setInterval(flush, 4000);
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onHide);
    return () => { alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', onHide); flush(); src?.destroy(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.itemId]);

  const watched = Math.min(100, Math.round(cover(ranges) * 100));
  let next: React.ReactNode;
  if (!done) next = <button className="btn btn-navy" disabled title="Watch the whole video first">Next ›</button>;
  else if (nav.itemQuiz && !nav.itemQuiz.passed) next = <Link className="btn btn-gold" href={nav.itemQuiz.url}>Take topic quiz ›</Link>;
  else if (nav.nextItemUrl) next = <Link className="btn btn-navy" href={nav.nextItemUrl}>{nav.nextLabel} ›</Link>;
  else if (nav.courseQuiz && !nav.courseQuiz.passed) next = <Link className="btn btn-gold" href={nav.courseQuiz.url}>Take the quiz ›</Link>;
  else next = <Link className="btn btn-gold" href={nav.courseUrl}>{nav.backLabel} ›</Link>;

  return (<>
    <div className="player">
      {props.provider === 'vimeo' && props.vimeoId ? <div ref={vmref} /> : <video ref={vref} src={props.videoUrl} controls playsInline preload="metadata" controlsList="nodownload" />}
    </div>
    <div className="track">
      <div className="lbl"><span>Watched: <b>{watched}%</b> {done && <>· <span className="badge b-ok">Complete</span></>}</span><span>Green = parts you have really watched</span></div>
      <div className="ranges">{ranges.map((r, i) => <i key={i} style={{ left: r[0] * 100 + '%', width: (r[1] - r[0]) * 100 + '%' }} />)}</div>
    </div>
    {msg && <div className="alert alert-warn mt1">{msg}</div>}
    <div className="note">Official length <b>{props.officialLength}</b> (used for CPD points). Progress is saved every few seconds and you can resume on any device. <b>Skipping ahead does not count</b>: only the parts you really watch turn green, and the {nav.nextLabel.includes('topic') ? 'topic' : 'lesson'} completes at {props.doneAt}%.{props.provider !== 'vimeo' && ' Demo video: a short sample clip stands in for the Vimeo video.'}</div>
    <div className="nav-btns">{nav.prevUrl ? <Link className="btn btn-line" href={nav.prevUrl}>‹ Previous</Link> : <span />}<span>{next}</span></div>
    <CourseBar pct={pct} />
  </>);
}

// Keeps the sidebar progress bar in step with the server.
function CourseBar({ pct }: { pct: number }) {
  useEffect(() => { const el = document.getElementById('cbar'); if (el) el.style.width = pct + '%'; }, [pct]);
  return null;
}
