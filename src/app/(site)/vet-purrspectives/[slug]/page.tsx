import ReadingPage from '@/components/learn/ReadingPage';
import { getCourseBySlug } from '@/lib/catalog';

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) {
  const c = await getCourseBySlug((await params).slug);
  return { title: c?.title || 'Not found' };
}
export default async function Page({ params }: P) {
  return <ReadingPage slug={(await params).slug} type="purrspective" base="/vet-purrspectives/" />;
}
