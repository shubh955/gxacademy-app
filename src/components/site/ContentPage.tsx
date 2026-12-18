import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { Banner } from '../ui';

// Pages staff edit in Admin › Pages (FAQ, terms, privacy).
export async function pageMeta(slug: string) {
  const p = await db.page.findUnique({ where: { slug } });
  return { title: p?.seoTitle?.replace(/ \| GX Academy$/, '') || p?.title || 'Page', description: p?.seoDescription || undefined };
}
export default async function ContentPage({ slug, children }: { slug: string; children?: React.ReactNode }) {
  const p = await db.page.findUnique({ where: { slug } });
  if (!p || p.status !== 'published') notFound();
  return (<>
    <Banner title={p.title} crumbs={[['Home', '/'], [p.title]]} />
    <div className="page"><div className="wrap article" style={{ maxWidth: 820 }}>
      <div className="rich" dangerouslySetInnerHTML={{ __html: p.body }} />
      {children}
    </div></div>
  </>);
}
