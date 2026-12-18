'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, toast } from '@/lib/client';

export function Countdown({ start, state }: { start: string; state: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  let s = now == null ? 0 : Math.max(0, Math.floor((new Date(start).getTime() - now) / 1000));
  if (state !== 'upcoming') s = 0;
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  const p = (n: number) => String(n).padStart(2, '0');
  return (
    <div className="countdown"><span className="lab">{state === 'past' ? 'Event ended' : state === 'live' ? 'Live now' : 'Starts in'}</span>{' '}
      <span><b>{p(d)}</b> Days</span> <span><b>{p(h)}</b> Hours</span> <span><b>{p(m)}</b> Minutes</span></div>
  );
}
export function LocalTime({ iso }: { iso: string }) {
  const [t, setT] = useState('');
  useEffect(() => { setT(new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' })); }, [iso]);
  return <b>{t || '…'}</b>;
}
export function CalBox({ webinarId }: { webinarId: number }) {
  return (
    <a className="cal-box" href={`/api/webinars/${webinarId}/ics`} onClick={() => toast('Calendar file downloaded', 'Open it to add the event to Outlook, Google or Apple Calendar.')}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/img/calendar.png" alt="" /><b>Add this Event to your Calendar!</b>
    </a>
  );
}
export function JoinButton({ webinarId }: { webinarId: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function finish() {
    setBusy(true);
    try {
      await api(`/api/webinars/${webinarId}/join`, { body: { minutes: 60 } });
      await api('/api/demo/live', { body: { webinarId: null } }).catch(() => null);
      toast('🎉 Attendance recorded', '1 structured CPD point added to Academy Live on your CE Dashboard.');
      setOpen(false); router.refresh();
    } catch (e) { toast('Could not record attendance', (e as Error).message); } finally { setBusy(false); }
  }
  return (<>
    <button className="btn btn-gold" onClick={() => setOpen(true)}>Join live webinar</button>
    {open && (
      <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}>
        <div className="modal" role="dialog" aria-modal="true"><h3>Joining the live webinar…</h3>
          <p>On the live site this opens the BigMarker room inside this page. BigMarker reports who attended, and the system matches them by email.</p>
          <div className="alert alert-info">Demo: click “Finish webinar” to attend for 60 minutes.</div>
          <div className="acts"><button className="btn btn-line" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-gold" disabled={busy} onClick={finish}>Finish webinar</button></div>
        </div>
      </div>
    )}
  </>);
}
export function PretendLive({ webinarId }: { webinarId: number }) {
  const router = useRouter();
  return <button className="btn btn-line btn-sm" onClick={async () => { await api('/api/demo/live', { body: { webinarId } }); router.refresh(); }}>Demo: pretend the webinar is live now</button>;
}
