import Header from '@/components/Header';
import { getCurrentUser } from '@/lib/auth';
import { mainMenu, userLinks, headerUser } from '@/lib/menu';

// Login, sign-up and password pages: same header, no footer (as on the current site).
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const u = await getCurrentUser();
  const [menu, links] = await Promise.all([mainMenu(), u ? userLinks(u) : Promise.resolve([])]);
  return (<>
    <Header menu={menu} user={headerUser(u)} userLinks={links} />
    <main id="main">{children}</main>
  </>);
}
