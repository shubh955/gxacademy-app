import { db } from './db';

// Site settings editable in Admin > Settings. Open questions from the plan are switches here,
// so GreenCross can decide without a code change.
export const SETTING_DEFAULTS: Record<string, { value: string; label: string; help: string; options?: string[] }> = {
  quiz_pass_required: { value: 'true', label: 'Learner must pass the quiz to earn CE', help: 'Open question 3. "false" counts any finished attempt, like the current site.', options: ['true', 'false'] },
  video_completion_rule: { value: 'ranges', label: 'How video watching is counted', help: 'Open question 5. "ranges" = only parts really played count (skipping does not). "furthest" = furthest point reached, like the current site.', options: ['ranges', 'furthest'] },
  external_ce_auto_approve: { value: 'false', label: 'Approve uploaded external CE automatically', help: 'Current site has this switch too.', options: ['true', 'false'] },
  demo_time_scale: { value: '60', label: 'Demo speed for reading timers', help: '60 = one required minute takes one second. Use 1 for real time.' },
  live_override_webinar: { value: '', label: 'Demo: webinar shown as live now', help: 'Webinar id. Empty = use the real start time.' },
  registration_requires_approval: { value: 'true', label: 'New registrations need approval', help: 'Sign-ups go to Admin > Registrations.', options: ['true', 'false'] },
  ltv_mode: { value: 'mock', label: "Let's Talk Vet connection", help: '"mock" = demo responses. "live" needs the API URL and key from Let\'s Talk Vet (on hold).', options: ['mock', 'live'] },
};

export async function getSetting(key: string): Promise<string> {
  const s = await db.setting.findUnique({ where: { key } });
  return s?.value ?? SETTING_DEFAULTS[key]?.value ?? '';
}
export async function getSettings(): Promise<Record<string, string>> {
  const rows = await db.setting.findMany();
  const out: Record<string, string> = {};
  for (const k of Object.keys(SETTING_DEFAULTS)) out[k] = SETTING_DEFAULTS[k].value;
  for (const r of rows) out[r.key] = r.value;
  return out;
}
export async function setSetting(key: string, value: string) {
  await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
}
