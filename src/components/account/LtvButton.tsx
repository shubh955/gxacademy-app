'use client';
// Buttons that belong to Let's Talk Vet (card, subscription, seats, invoices). The connection is on hold,
// so they show the on-hold notice. "My Account" also logs the request through /api/ltv/my-account.
import { LtvNotice } from '@/components/Header';
import { api, openModal } from '@/lib/client';

export default function LtvButton({ what, label, className = 'btn btn-ghost', myAccount }: { what: string; label: React.ReactNode; className?: string; myAccount?: boolean }) {
  async function go() {
    if (myAccount) {
      const r: { onHold: boolean; url?: string } = await api('/api/ltv/my-account', { method: 'POST' }).catch(() => ({ onHold: true }));
      if (r.url && !r.onHold) { window.location.href = r.url; return; }
    }
    openModal("Let's Talk Vet", <LtvNotice what={what} />);
  }
  return <button type="button" className={className} onClick={go}>{label}</button>;
}
