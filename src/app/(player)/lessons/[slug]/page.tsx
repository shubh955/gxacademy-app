import LessonPage from '@/components/learn/LessonPage';
import { getItemBySlug } from '@/lib/catalog';

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) {
  const f = await getItemBySlug((await params).slug);
  return { title: f?.item.title || 'Not found' };
}
export default async function Page({ params }: P) {
  return <LessonPage slug={(await params).slug} base="/lessons/" />;
}
