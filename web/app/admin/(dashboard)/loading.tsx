/**
 * Route-segment loading UI (perf note §Known issues).
 * Shown immediately whenever the user navigates between admin pages while the
 * server re-renders, so navigation never feels frozen — the browser gets an
 * instant progress indicator instead of a silent delay.
 */
export default function AdminLoading() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center" role="status" aria-live="polite">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-muted border-t-ring" />
      <p className="mt-4 text-sm text-muted-foreground">Loading…</p>
    </div>
  );
}