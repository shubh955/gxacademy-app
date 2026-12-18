import { listCourses } from '@/lib/catalog';
import { requireUser } from '@/lib/auth';
import { statusFor, type SP } from '@/lib/pages';
import Listing, { F } from '@/components/site/Listing';

export const metadata = { title: 'On-Demand Courses' };
export default async function Page({ searchParams }: { searchParams: SP }) {
  await requireUser('/learning-pathways');
  const q = await searchParams;
  const all = await listCourses({ types: ['pathway'] });
  return <Listing title="On-Demand Courses" sub="Learning pathways: step-by-step courses where every topic has a video and a short quiz. Each topic earns 1 structured CPD point." all={all} defs={[F.topic, F.idealFor, F.year]} q={q} status={await statusFor(all)} cols="g2" />;
}
