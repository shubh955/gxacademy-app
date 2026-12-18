// "My Account": the live site asks Let's Talk Vet for a login code, then opens
// learner.letstalkvet.com/user-profile/edit/{email}?lc={code}. The connection is on hold:
// in "mock" mode the request is logged and the page shows an on-hold message.
import { db } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { handler, ok, apiUser } from '@/lib/api';

export const POST = handler(async () => {
  const u = await apiUser();
  const mode = await getSetting('ltv_mode');
  await db.partnerRequest.create({ data: { direction: 'out', endpoint: 'POST auth-service/open/v1/login-codes', status: mode === 'mock' ? 0 : 501, ok: false,
    request: JSON.stringify({ email: u.email }), response: mode === 'mock' ? '{"note":"on hold - mock mode"}' : '{"note":"live mode needs LTV_API_URL and LTV_API_KEY"}' } });
  return ok({ onHold: true });
});
