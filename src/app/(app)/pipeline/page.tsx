import { requirePagePermission } from '@/server/page-auth';
import { PipelineClient } from './PipelineClient';

export default async function PipelinePage() {
  await requirePagePermission('leads:view');
  return <PipelineClient />;
}
