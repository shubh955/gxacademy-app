'use client';
// Thin gold bar at the top of the screen. It starts the moment an internal link is clicked
// (so the site never feels stuck) and finishes when the new page has loaded.
// Other code can also start it with: window.dispatchEvent(new Event('gx:nav-start'))
import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export default function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [pct, setPct] = useState(0);
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const safety = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopTimers = () => {
    if (timer.current) clearInterval(timer.current);
    if (safety.current) clearTimeout(safety.current);
    timer.current = null; safety.current = null;
  };

  const start = () => {
    stopTimers();
    setOn(true); setPct(8);
    // creep towards 90% while waiting
    timer.current = setInterval(() => setPct(p => (p < 90 ? p + (90 - p) * 0.08 : p)), 200);
    // never leave the bar hanging (e.g. link to the same page)
    safety.current = setTimeout(done, 15000);
  };

  const done = () => {
    stopTimers();
    setPct(100);
    setTimeout(() => { setOn(false); setPct(0); }, 250);
  };

  // finish whenever the URL actually changes
  useEffect(() => { if (on) done(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [pathname, search]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement)?.closest?.('a') as HTMLAnchorElement | null;
      if (!a || !a.href || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname.startsWith('/api/')) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page / #hash
      start();
    };
    const onManual = () => start();
    document.addEventListener('click', onClick, true);
    window.addEventListener('gx:nav-start', onManual);
    return () => { document.removeEventListener('click', onClick, true); window.removeEventListener('gx:nav-start', onManual); stopTimers(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div className="nav-progress" aria-hidden="true" style={{ opacity: on ? 1 : 0, width: pct + '%' }} />;
}
