import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { getCurrentUser } from '@/lib/auth';
import { mainMenu, userLinks, headerUser } from '@/lib/menu';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const u = await getCurrentUser();
  const [menu, links] = await Promise.all([mainMenu(), u ? userLinks(u) : Promise.resolve([])]);
  return (<>
    <Header menu={menu} user={headerUser(u)} userLinks={links} />
    <main id="main">{children}</main>
    <Footer />
  </>);
}
