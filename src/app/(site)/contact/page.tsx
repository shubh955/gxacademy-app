import { getCurrentUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { Banner } from '@/components/ui';
import ContactForm from '@/components/site/ContactForm';

export const metadata = { title: 'Contact' };
export default async function Page() {
  const u = await getCurrentUser();
  const p = await db.page.findUnique({ where: { slug: 'contact' } });
  return (<>
    <Banner title={p?.title || 'Contact us'} sub={<span dangerouslySetInnerHTML={{ __html: (p?.body || '').replace(/<\/?p>/g, '') }} />} crumbs={[['Home', '/'], ['Contact']]} />
    <div className="page"><div className="wrap" style={{ maxWidth: 720 }}><ContactForm name={u?.displayName || ''} email={u?.email || ''} /></div></div>
  </>);
}
