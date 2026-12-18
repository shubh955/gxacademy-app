import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { certificateFor } from '@/lib/account';
import { PrintButton } from '@/components/account/Nav';
import { fmtDate } from '@/lib/util';

export async function generateMetadata({ params }: { params: Promise<{ number: string }> }) {
  return { title: 'Certificate ' + decodeURIComponent((await params).number) };
}

export default async function CertificatePage({ params }: { params: Promise<{ number: string }> }) {
  const number = decodeURIComponent((await params).number);
  const u = await requireUser('/certificate/' + encodeURIComponent(number));
  const c = await certificateFor(u, number);
  if (!c) notFound();
  const course = c.kind === 'course';
  return (
    <div className="cert-page"><div className="wrap">
      <div className="row spread mb2"><Link href={c.own ? c.back : u.isAdmin ? '/admin' : '/manage-members/' + c.ownerId}>‹ Back</Link><PrintButton /></div>
      <div className="cert">
        <div className="top">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/img/logo-white.webp" alt="Greencross Pet Wellness Company" /><span>GX ACADEMY</span>
        </div>
        <div className="mid">
          <h1>CERTIFICATE</h1>
          <div style={{ letterSpacing: 4, color: '#6b7280', fontWeight: 800 }}>OF {course ? 'COMPLETION' : 'ATTENDANCE'}</div>
          <div className="to">This certifies that</div>
          <div className="name">{c.name}</div>
          <div className="to" style={{ marginTop: 0 }}>has {course ? 'successfully completed' : 'attended the live webinar'}</div>
          <div className="for">{c.title}</div>
          {c.line && <div className="to" style={{ marginTop: 10 }}>{c.line}</div>}
          {c.points && <div style={{ marginTop: 16, fontWeight: 800, color: '#001939', fontSize: 20 }}>{c.points}</div>}
        </div>
        <div className="foot">
          <div><b>{fmtDate(c.issuedOn)}</b>Date</div>
          <div style={{ textAlign: 'center' }}><b>GX Academy</b>Greencross Pet Wellness Company</div>
          <div style={{ textAlign: 'right' }}><b>{c.number}</b>Certificate number</div>
        </div>
      </div>
      <p className="center small muted mt2">“Download PDF” opens the print dialog. Choose “Save as PDF” to keep a copy.</p>
    </div></div>
  );
}
