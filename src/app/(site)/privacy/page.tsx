import ContentPage, { pageMeta } from '@/components/site/ContentPage';

export const dynamic = 'force-dynamic';
export async function generateMetadata() { return pageMeta('privacy'); }
export default function Page() { return <ContentPage slug="privacy" />; }
