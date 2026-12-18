import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { Banner } from '@/components/ui';
import { DetailsForm, PasswordForm } from '@/components/account/ProfileForms';
import LtvButton from '@/components/account/LtvButton';
import { totals } from '@/lib/ce';
import { currentCeYear } from '@/lib/account';
import { ROLE_NAMES, initials, fmtShort, fmtDate, pts } from '@/lib/util';

export const metadata = { title: 'My Profile' };

const SUBS: Record<string, [string, string]> = {
  active: ['Active', 'b-ok'], expiring: ['Ending soon', 'b-warn'], expired: ['Expired', 'b-bad'], payment_failed: ['Payment failed', 'b-bad'], cancelled: ['Cancelled', 'b-gray'],
};

export default async function MyProfile() {
  const u = await requireUser('/my-profile');
  const year = currentCeYear();
  const [badges, mine, certs, awards] = await Promise.all([
    db.badge.findMany({ orderBy: { id: 'asc' } }),
    db.userBadge.findMany({ where: { userId: u.id } }),
    db.certificate.findMany({ where: { userId: u.id, revokedAt: null }, orderBy: { issuedOn: 'desc' } }),
    db.ceAward.findMany({ where: { userId: u.id, ceYear: year } }),
  ]);
  const t = totals(awards);
  const sub = SUBS[u.subscriptionStatus] || [u.subscriptionStatus, 'b-gray'];
  return (<>
    <Banner title="My Profile" crumbs={[['Home', '/'], ['My Profile']]} />
    <div className="page"><div className="wrap c-grid">
      <div>
        <div className="boxed"><div className="profile-head">
          <span className="avatar lg">{initials(u.displayName)}</span>
          <div>
            <h2 className="mb0">{u.displayName}</h2>
            <div className="muted">{u.jobTitle}{u.practice ? ' · ' + u.practice.name : ''}</div>
            <div className="row mt1" style={{ gap: 6 }}>
              <span className="badge b-navy">{ROLE_NAMES[u.role]}</span>
              {u.isLeader && <span className="badge b-gray">Practice leader</span>}
            </div>
          </div>
        </div></div>
        <DetailsForm initial={{ firstName: u.firstName, lastName: u.lastName, displayName: u.displayName, email: u.email, phone: u.phone, jobTitle: u.jobTitle, city: u.city, country: u.country, profession: u.profession }} />
        <PasswordForm />
        <div className="boxed"><h3>Badges</h3>
          <div className="badges">
            {badges.map(b => {
              const has = mine.find(x => x.badgeId === b.id);
              return (
                <div key={b.id} className={'bdg' + (has ? '' : ' off')}>
                  <div className="i">{b.icon}</div><b>{b.name}</b><span className="small muted">{b.description}</span>
                  {has && <div className="small muted">Earned {fmtShort(has.awardedAt)}</div>}
                </div>
              );
            })}
          </div>
          {!badges.length && <p className="small muted">No badges yet.</p>}
        </div>
      </div>
      <aside>
        <div className="boxed"><h3>This CE year ({year})</h3>
          <div className="stat-line"><span>Total structured</span><b>{pts(t.total)}</b></div>
          <div className="stat-line"><span>Unstructured</span><b>{pts(t.academyU)}</b></div>
          <Link className="btn btn-navy btn-sm mt1" href="/my-ce-dashboard">Open CE Dashboard</Link>
        </div>
        <div className="boxed"><h3>Subscription</h3>
          <div className="stat-line"><span>Status</span><span className={'badge ' + sub[1]}>{sub[0]}</span></div>
          {u.subscriptionEndsAt && <div className="stat-line"><span>{u.subscriptionStatus === 'expired' ? 'Ended' : 'Renews or ends'}</span><b>{fmtDate(u.subscriptionEndsAt)}</b></div>}
          <div className="stat-line"><span>Practice</span><b>{u.practice?.name || '—'}</b></div>
          <p className="small muted">Your card details and subscription are managed in Let&apos;s Talk Vet.</p>
          <LtvButton myAccount what="Your profile, card details and subscription" label="My Account" className="btn btn-line btn-sm" />
        </div>
        <div className="boxed"><h3>Certificates</h3>
          {certs.map(c => (
            <div key={c.id} className="stat-line"><Link href={'/certificate/' + c.number}>{c.title}</Link><span className="small muted" style={{ whiteSpace: 'nowrap', marginLeft: 8 }}>{fmtShort(c.issuedOn)}</span></div>
          ))}
          {!certs.length && <p className="small muted">No certificates yet.</p>}
        </div>
      </aside>
    </div></div>
  </>);
}
