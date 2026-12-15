import { requirePagePermission } from '@/server/page-auth';
import { PackagesPage } from '@/components/packages/PackagesPage';

export default async function PackagesRoutePage() {
  await requirePagePermission('packages:view');
  return <PackagesPage />;
}
