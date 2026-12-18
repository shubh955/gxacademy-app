'use client';
// Toasts and the shared modal. Any client code can open them with toast() / openModal() from lib/client.
import { useEffect, useState } from 'react';

type T = { id: number; title: string; message: string };
export default function Overlays() {
  const [toasts, setToasts] = useState<T[]>([]);
  const [modal, setModal] = useState<{ title: string; body: React.ReactNode } | null>(null);
  useEffect(() => {
    const t = (e: Event) => {
      const d = (e as CustomEvent).detail; const id = Date.now() + Math.random();
      setToasts(x => [...x, { id, ...d }]);
      setTimeout(() => setToasts(x => x.filter(y => y.id !== id)), 5200);
    };
    const m = (e: Event) => setModal((e as CustomEvent).detail);
    const c = () => setModal(null);
    window.addEventListener('gx-toast', t); window.addEventListener('gx-modal', m); window.addEventListener('gx-modal-close', c);
    return () => { window.removeEventListener('gx-toast', t); window.removeEventListener('gx-modal', m); window.removeEventListener('gx-modal-close', c); };
  }, []);
  return (<>
    <div className="toasts">{toasts.map(t => <div className="toast" key={t.id}><b>{t.title}</b>{t.message}</div>)}</div>
    {modal && (
      <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) setModal(null); }}>
        <div className="modal" role="dialog" aria-modal="true">
          <h3>{modal.title}</h3>{modal.body}
          <div className="acts"><button className="btn btn-navy" onClick={() => setModal(null)}>OK</button></div>
        </div>
      </div>
    )}
  </>);
}
