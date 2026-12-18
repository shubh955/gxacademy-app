// Server-safe layout bits for admin pages.
import Link from 'next/link';
import type { ReactNode } from 'react';

export function PageHead({ title, sub, actions, back }: { title: string; sub?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="a-head">
      <div>
        {back && <Link href={back.href} className="a-back">← {back.label}</Link>}
        <h1>{title}</h1>
        {sub && <p className="a-sub">{sub}</p>}
      </div>
      {actions && <div className="a-head-acts">{actions}</div>}
    </div>
  );
}
export function Card({ title, children, actions, className }: { title?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={'a-card' + (className ? ' ' + className : '')}>
      {(title || actions) && <div className="a-card-head">{title && <h2>{title}</h2>}{actions && <div className="a-row">{actions}</div>}</div>}
      {children}
    </section>
  );
}
export function ViewOnly({ show }: { show: boolean }) {
  if (!show) return null;
  return <div className="a-alert a-alert-info">Your role can view this area but not change it.</div>;
}
export function Kpi({ label, value, href, tone }: { label: string; value: ReactNode; href?: string; tone?: 'warn' | 'bad' }) {
  const inner = <><div className="a-kpi-val">{value}</div><div className="a-kpi-label">{label}</div></>;
  return href ? <Link href={href} className={'a-kpi' + (tone ? ' ' + tone : '')}>{inner}</Link> : <div className={'a-kpi' + (tone ? ' ' + tone : '')}>{inner}</div>;
}
