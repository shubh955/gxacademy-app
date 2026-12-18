'use client';
// Reading/listening timer: counts only while the page is visible (and, for podcasts, while playing).
// The server checks the time between beats, so a fast clock in the browser does not help.
import { useEffect, useRef, useState } from 'react';
import { api, awardToast } from '@/lib/client';
import { fmtDate } from '@/lib/util';

export default function ReadTimer({ courseId, isPodcast, audioUrl, title, required, initialSeconds, completedOn, fixedMinutes, scale }: {
  courseId: number; isPodcast: boolean; audioUrl: string; title: string; required: number; initialSeconds: number; completedOn: string | null; fixedMinutes: number; scale: number;
}) {
  const [secs, setSecs] = useState(initialSeconds);
  const [done, setDone] = useState<string | null>(completedOn);
  const [playing, setPlaying] = useState(!isPodcast);
  const acc = useRef(0);
  const aref = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (done) return;
    const tick = setInterval(() => { if (playing && document.visibilityState === 'visible') { acc.current += 1; setSecs(s => Math.min(required, s + 1)); } }, 1000);
    const send = setInterval(async () => {
      if (!acc.current) return;
      const n = acc.current; acc.current = 0;
      try {
        const r = await api('/api/learning/read', { body: { courseId, seconds: n } });
        if (r.courseCompleted) { setDone(new Date().toISOString().slice(0, 10)); setSecs(required); awardToast(r); aref.current?.pause(); }
      } catch { acc.current += n; }
    }, 2000);
    return () => { clearInterval(tick); clearInterval(send); };
  }, [playing, done, courseId, required]);

  const pct = done ? 100 : Math.min(99, Math.round((secs / required) * 100));
  const shownMin = Math.min(fixedMinutes, Math.floor((secs * scale) / 60));
  return (<>
    {isPodcast && (
      <div className="audio mb2" style={{ flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div className="small" style={{ marginBottom: 6 }}>{title}</div>
          <audio ref={aref} src={audioUrl} controls style={{ width: '100%' }} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
        </div>
      </div>
    )}
    <div className="boxed" id="timer-box-inner">
      <h3>Your progress</h3>
      <div className={'bar lg' + (done ? ' green' : '')}><i style={{ width: pct + '%' }} /></div>
      <p className="small">{done ? `✓ Completed ${fmtDate(done)}` : isPodcast && !playing ? 'Press play to start listening.' : `${isPodcast ? 'Listening' : 'Reading'} time is being counted… ${shownMin} of ${fixedMinutes} min`}</p>
      {scale > 1 && <p className="small muted mb0">Demo: time is shortened so <b>1 minute = {scale === 60 ? '1 second' : `${60 / scale} seconds`}</b>. Change it in Admin › Settings.</p>}
    </div>
  </>);
}
