import { listCourses } from '@/lib/catalog';
import { requireUser } from '@/lib/auth';
import { statusFor, type SP } from '@/lib/pages';
import Listing, { F } from '@/components/site/Listing';

export const metadata = { title: 'Vet Purrspectives' };
export default async function Page({ searchParams }: { searchParams: SP }) {
  await requireUser('/vet-purrspectives');
  const q = await searchParams;
  const all = await listCourses({ types: ['purrspective'] });
  return <Listing title="Vet Purrspectives" sub="Stories and perspectives from life in veterinary practice." all={all} defs={[F.year]} q={q} status={await statusFor(all)} />;
}
