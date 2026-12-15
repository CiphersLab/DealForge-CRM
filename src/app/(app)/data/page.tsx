import { requirePagePermission } from '@/server/page-auth';
import { DataTransferPage } from '@/components/data/DataTransferPage';

export default async function DataTransferRoutePage() {
  await requirePagePermission('leads:view');
  return <DataTransferPage />;
}
