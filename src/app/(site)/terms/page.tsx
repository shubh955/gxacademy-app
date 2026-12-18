import ContentPage, { pageMeta } from '@/components/site/ContentPage';

export const dynamic = 'force-dynamic';
export async function generateMetadata() { return pageMeta('terms'); }
export default function Page() { return <ContentPage slug="terms" />; }
