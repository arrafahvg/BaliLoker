import ArticleForm from "@/components/admin/articles/article-form";

export const dynamic = "force-dynamic";

export default function NewArticlePage() {
  return (
    <div className="container-page py-6 sm:py-8 max-w-6xl">
      <ArticleForm />
    </div>
  );
}
