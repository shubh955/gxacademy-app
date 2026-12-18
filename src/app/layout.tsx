import type { Metadata } from 'next';
import './globals.css';
import { Suspense } from 'react';
import Overlays from '@/components/Overlays';
import NavProgress from '@/components/NavProgress';
// DEMO button turned off. To bring it back, uncomment these lines and the <DemoFab> block below.
// import DemoFab from '@/components/DemoFab';
// import { db } from '@/lib/db';
// import { getCurrentUser } from '@/lib/auth';
// import { ROLE_NAMES, initials } from '@/lib/util';

export const metadata: Metadata = {
  title: { default: 'GX Academy – Greencross Pet Wellness Company', template: '%s | GX Academy – Greencross Pet Wellness Company' },
  description: 'On-demand CPD, live webinars and journal summaries for veterinarians and vet nurses.',
  icons: { icon: '/assets/img/favicon.png' },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // const demo = process.env.DEMO_MODE === 'true';
  // const me = await getCurrentUser();
  // const users = demo ? await db.user.findMany({ where: { deletedAt: null, status: 'active' }, orderBy: { id: 'asc' }, include: { memberships: true } }) : [];
  return (
    // suppressHydrationWarning: browser extensions (e.g. QuillBot, Grammarly) add attributes to <html>/<body>
    <html lang="en-AU" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <Suspense fallback={null}><NavProgress /></Suspense>
        <div id="app">{children}</div>
        <Overlays />
        {/* {demo && <DemoFab meId={me?.id ?? null} users={users.map(u => ({
          id: u.id, name: u.displayName, email: u.email, initials: initials(u.displayName),
          role: ROLE_NAMES[u.role] + (u.memberships.some(m => m.isLeader) ? ' · Practice leader' : '') + (u.role === 'subscriber' ? ' · ' + u.jobTitle : ''),
        }))} />} */}
      </body>
    </html>
  );
}
