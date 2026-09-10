/**
 * Route-segment loading UI (§ nav feedback).
 * Shown immediately whenever the user navigates between pages while Next.js
 * re-renders the target page, so navigation never feels silent — the browser
 * gets an instant spinner instead of a frozen blank/half-rendered page.
 */
import LoadingSpinner from "@/components/ui/loading-spinner";

export default function RootLoading() {
  return <LoadingSpinner />;
}