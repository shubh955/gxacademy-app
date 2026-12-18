import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { canEdit } from '@/lib/permissions';
import { PageHead } from '@/components/admin/Page';
import WebinarForm from '../WebinarForm';
import { webinarOptions } from '../load';

export const dynamic = 'force-dynamic';

export default async function NewWebinar() {
  const u = await requireAdmin('webinars');
  if (!canEdit(u.role, 'webinars')) redirect('/admin/webinars');
  return (
    <>
      <PageHead title="Add webinar" back={{ href: '/admin/webinars', label: 'Webinars' }} />
      <WebinarForm webinar={null} canEdit {...await webinarOptions()} />
    </>
  );
}
