import { requirePageUser } from '@/server/page-auth';
import { KnowledgeBaseHome } from '@/components/knowledge/KnowledgeBaseHome';

export default async function KnowledgeBasePage() {
  await requirePageUser();
  return <KnowledgeBaseHome />;
}
