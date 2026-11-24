import { notFound } from "next/navigation";
import { getAdminArticleById } from "@/lib/repositories/articles";
import ArticleForm from "@/components/admin/articles/article-form";

export const dynamic = "force-dynamic";

interface EditArticlePageProps {
  params: Promise<{ id: string }>;
}

export default async function EditArticlePage({ params }: EditArticlePageProps) {
  const { id } = await params;
  const article = await getAdminArticleById(id);

  if (!article) {
    notFound();
  }

  return (
    <div className="container-page py-6 sm:py-8 max-w-6xl">
      <ArticleForm initialData={article} />
    </div>
  );
}
