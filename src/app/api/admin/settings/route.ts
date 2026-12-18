// Admin › Settings: switches from SETTING_DEFAULTS. Only roles with full rights on CE rules can change them.
import { handler, body, ok, apiAdmin, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import { SETTING_DEFAULTS, getSettings, getSetting, setSetting } from '@/lib/settings';
import { isFull } from '@/lib/admin/scope';
import { SettingS } from '@/lib/admin/schemas';

export const GET = handler(async () => {
  await apiAdmin('rules');
  return ok({ settings: await getSettings() });
});
export const PUT = handler(async (req: Request) => {
  const u = await apiAdmin('rules', true);
  if (!isFull(u, 'rules')) throw new ApiError(403, 'Your role cannot change settings.');
  const b = await body(req, SettingS);
  const def = SETTING_DEFAULTS[b.key];
  if (!def) throw new ApiError(422, 'Unknown setting.', { key: 'Unknown setting' });
  const value = b.value.trim();
  if (def.options && !def.options.includes(value)) throw new ApiError(422, `Choose one of: ${def.options.join(', ')}.`, { [b.key]: 'Choose from the list' });
  if (b.key === 'demo_time_scale' && !(Number(value) >= 1 && Number(value) <= 3600)) throw new ApiError(422, 'Enter a number from 1 to 3600.', { [b.key]: '1 to 3600' });
  if (b.key === 'live_override_webinar' && value && !/^\d+$/.test(value)) throw new ApiError(422, 'Enter a webinar id or leave empty.', { [b.key]: 'Webinar id (number)' });
  const before = await getSetting(b.key);
  await setSetting(b.key, value);
  await audit(u, 'update', 'setting', b.key, `Changed setting "${def.label}": "${before}" → "${value}"`, { value: before }, { value });
  return ok({ key: b.key, value });
});
