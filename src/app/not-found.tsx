import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { getCurrentUser } from '@/lib/auth';
import { mainMenu, userLinks, headerUser } from '@/lib/menu';
import { Banner } from '@/components/ui';

export default async function NotFound() {
  const u = await getCurrentUser();
  const [menu, links] = await Promise.all([mainMenu(), u ? userLinks(u) : Promise.resolve([])]);
  return (<>
    <Header menu={menu} user={headerUser(u)} userLinks={links} />
    <main id="main">
      <Banner title="Page not found" crumbs={[['Home', '/'], ['Not found']]} />
      <div className="page"><div className="wrap"><div className="empty">We could not find that page. It may have moved. <Link href="/">Go to the home page</Link> or <Link href="/advanced-search">search the library</Link>.</div></div></div>
    </main>
    <Footer />
  </>);
}
