import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/label";

/**
 * Placeholder for a single job card while the job list loads — mirrors the real
 * JobCard layout (logo, badge/title, badge) so the swap to real content is
 * seamless (spec §69: skeleton loaders for job lists).
 */
export function JobCardSkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("rounded-2xl border border-border bg-card p-4 sm:p-5", className)}>
      <div className="flex items-start gap-3">
        <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <Skeleton className="h-3 w-1/3 rounded-full" />
          <Skeleton className="mt-2 h-4 w-3/4 rounded-md" />
          <Skeleton className="mt-1.5 h-3.5 w-1/2 rounded-md" />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1.5">
        <Skeleton className="h-3.5 w-24 rounded-full" />
        <Skeleton className="h-3.5 w-28 rounded-full" />
        <Skeleton className="h-3.5 w-20 rounded-full" />
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
        <Skeleton className="h-3 w-24 rounded-md" />
        <Skeleton className="h-3 w-10 rounded-md" />
      </div>
    </div>
  );
}

/**
 * Responsive skeleton job grid (1/2/3 columns) for Suspense fallbacks and the
 * root navigation loading screen.
 */
export function JobGridSkeleton({ count = 12, className }: { count?: number; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {Array.from({ length: count }, (_, i) => <JobCardSkeleton key={i} />)}
    </div>
  );
}