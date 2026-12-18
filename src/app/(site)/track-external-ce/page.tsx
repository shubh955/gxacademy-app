import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { Banner } from '@/components/ui';
import ExternalCeForm from '@/components/account/ExternalCeForm';
import { fmtShort, pts, sydDate } from '@/lib/util';

export const metadata = { title: 'Track External CE' };

export default async function TrackExternalCe() {
  const u = await requireUser('/track-external-ce');
  const mine = await db.externalCe.findMany({ where: { userId: u.id }, orderBy: [{ createdAt: 'desc' }] });
  return (<>
    <Banner title="Track External CE" sub="Add CPD you completed with another provider. Upload your certificate and our team will approve it."
      crumbs={[['Home', '/'], ['My CE Dashboard', '/my-ce-dashboard'], ['Track External CE']]} />
    <div className="page"><div className="wrap c-grid">
      <div><ExternalCeForm today={sydDate()} /></div>
      <aside><div className="boxed">
        <h3>Your entries</h3>
        {mine.map(x => (
          <div key={x.id} className="stat-line" style={{ alignItems: 'center', gap: 8 }}>
            <span>
              <b style={{ color: '#001939' }}>{x.title}</b><br />
              <span className="small muted">{fmtShort(x.date)} · {pts(x.hours)} h · {x.venue}</span>
              {x.filePath && <><br /><a className="small" href={'/api/uploads/' + x.id} target="_blank" rel="noopener">View certificate</a></>}
              {x.status === 'rejected' && x.note && <><br /><span className="small muted">Reason: {x.note}</span></>}
            </span>
            {x.status === 'approved' ? <span className="badge b-ok">Approved</span> : x.status === 'rejected' ? <span className="badge b-bad">Rejected</span> : <span className="badge b-warn">Pending</span>}
          </div>
        ))}
        {!mine.length && <p className="muted small">No entries yet.</p>}
        <p className="small muted mb0 mt1">Only approved entries count towards your points. An admin approves it in the admin panel, then the hours appear in Events CE on your dashboard.</p>
      </div></aside>
    </div></div>
  </>);
}
