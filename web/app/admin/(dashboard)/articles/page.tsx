import { getAdminArticles } from "@/lib/repositories/articles";
import ArticlesList from "@/components/admin/articles/articles-list";

export const dynamic = "force-dynamic";

interface ArticlesPageProps {
  searchParams: Promise<{ q?: string; status?: string }>;
}

export default async function AdminArticlesPage({ searchParams }: ArticlesPageProps) {
  const params = await searchParams;
  const articles = await getAdminArticles({
    search: params.q,
    status: params.status,
  });

  return (
    <div className="container-page py-6 sm:py-8">
      <ArticlesList
        articles={articles}
        searchQuery={params.q || ""}
        statusFilter={params.status || "all"}
      />
    </div>
  );
}
