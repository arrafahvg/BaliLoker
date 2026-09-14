/**
 * Route-segment loading UI (§ nav feedback).
 * Shown immediately whenever the user navigates between pages while Next.js
 * re-renders the target page, so navigation never feels silent — the browser
 * gets an instant skeleton preview (hero bar + job-card grid) instead of a
 * frozen spinner.
 */
import { Skeleton } from "@/components/ui/label";
import { JobGridSkeleton } from "@/components/jobs/job-card-skeleton";

export default function RootLoading() {
  return (
    <div className="container-page py-10 sm:py-12">
      <div className="mx-auto max-w-2xl space-y-3">
        <Skeleton className="h-5 w-40 rounded-full" />
        <Skeleton className="h-9 w-3/4 rounded-lg" />
        <Skeleton className="h-11 rounded-full" />
      </div>
      <JobGridSkeleton count={6} className="mt-10" />
    </div>
  );
}