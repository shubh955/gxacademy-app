import Link from 'next/link';
import { Banner } from '@/components/ui';

export default function NotFound() {
  return (<>
    <Banner title="Page not found" crumbs={[['Home', '/'], ['Not found']]} />
    <div className="page"><div className="wrap"><div className="empty">We could not find that page. It may have moved. <Link href="/">Go to the home page</Link> or <Link href="/advanced-search">search the library</Link>.</div></div></div>
  </>);
}
