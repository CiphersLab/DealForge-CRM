import { requirePagePermission } from '@/server/page-auth';
import { ProposalsClient } from './ProposalsClient';

export default async function ProposalsRoutePage() {
  await requirePagePermission('proposals:view');
  return <ProposalsClient />;
}
