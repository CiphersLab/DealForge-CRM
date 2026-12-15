import { notFound } from 'next/navigation';
import { requirePageUser } from '@/server/page-auth';
import { getKBArticle } from '@/data/knowledge-base';
import { KnowledgeBaseArticle } from '@/components/knowledge/KnowledgeBaseArticle';

export default async function KnowledgeBaseArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await requirePageUser();
  const { slug } = await params;
  const article = getKBArticle(decodeURIComponent(slug));
  if (!article) notFound();
  return <KnowledgeBaseArticle article={article} />;
}
