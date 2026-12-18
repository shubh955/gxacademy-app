import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { level } from '@/lib/permissions';
import { SETTING_DEFAULTS, getSettings } from '@/lib/settings';
import { RULE_VERSION, FIXED_MINUTES, pointsFromLength } from '@/lib/ce';
import { fmtDate, TYPE_LABELS } from '@/lib/util';
import { PageHead, Card } from '@/components/admin/Page';
import SettingsForm from './SettingsForm';

export const dynamic = 'force-dynamic';

export default async function Rules() {
  const u = await requireAdmin('rules');
  const [rules, settings] = await Promise.all([db.ceRule.findMany({ orderBy: [{ effectiveFrom: 'desc' }, { id: 'asc' }] }), getSettings()]);
  const examples = [25, 30, 45, 46, 60, 75, 90, 105, 106, 120].map(m => ({ m, p: pointsFromLength(m * 60) }));
  return (
    <>
      <PageHead title="CE rules & settings" sub={`Rules in use: ${RULE_VERSION}. The rules are in the code and covered by tests; this page shows them. Changes to the rules need a new rule version.`} />
      <Card title="CE rules">
        <table className="a-simple">
          <thead><tr><th>Content type</th><th>Length used</th><th>Points</th><th>Kind</th><th>Version</th><th>From</th></tr></thead>
          <tbody>{rules.map(r => <tr key={r.id}><td><b>{r.contentType}</b></td><td>{r.lengthUsed}</td><td>{r.points}</td><td>{r.pointsKind}</td><td>{r.version}</td><td className="nowrap">{fmtDate(r.effectiveFrom)}</td></tr>)}</tbody>
        </table>
      </Card>
      <div className="a-grid2">
        <Card title="Points by length (lectures and procedures)">
          <p className="a-small">Whole hours count 1 point each. Leftover minutes: 0–29 add nothing, 30–45 add 0.5, 46–59 add 1. Under 30 minutes in total gives 0.
            With a quiz the points are <b>structured</b>; without a quiz they are <b>unstructured</b>. A lecture with no length counts as 1 hour; a learning pathway gives 1 structured point per topic.</p>
          <table className="a-simple">
            <thead><tr><th>Length</th>{examples.map(e => <th key={e.m} className="num">{e.m} min</th>)}</tr></thead>
            <tbody><tr><td>Points</td>{examples.map(e => <td key={e.m} className="num"><b>{e.p}</b></td>)}</tr></tbody>
          </table>
        </Card>
        <Card title="Reading and listening content">
          <table className="a-simple">
            <thead><tr><th>Type</th><th className="num">Fixed time</th><th>Points</th></tr></thead>
            <tbody>{Object.entries(FIXED_MINUTES).map(([t, m]) => <tr key={t}><td>{TYPE_LABELS[t]}</td><td className="num">{m} min</td><td>{t === 'podcast' ? '0.5 unstructured' : 'None'}</td></tr>)}
              <tr><td>Live webinar</td><td className="num">—</td><td>Webinar points (normally 1), structured</td></tr>
              <tr><td>External CE</td><td className="num">—</td><td>Approved hours, structured</td></tr></tbody>
          </table>
          <p className="a-small a-muted">The CE year runs 1 July to 30 June. Total points = structured + live webinars + external.</p>
        </Card>
      </div>
      <Card title="Settings" className="" >
        <div id="settings" />
        <SettingsForm canEdit={level(u.role, 'rules') === 'full'} settings={Object.entries(SETTING_DEFAULTS).map(([key, d]) => ({ key, label: d.label, help: d.help, options: d.options || null, value: settings[key] ?? d.value, def: d.value }))} />
      </Card>
    </>
  );
}
