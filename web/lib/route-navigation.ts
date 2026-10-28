/**
 * Pushes a URL with the App Router, but skips the navigation when the target
 * is the URL that is already open.
 *
 * Why this matters: `router.push` to the URL that is already open starts a
 * navigation that never commits, and the route-loading overlay
 * (`components/layout/route-loading-overlay.tsx`) only hides when it sees the
 * URL change. So the overlay appears after its delay and then covers the page
 * with a full-screen `z-[100]` scrim until its 10s safety timeout — blocking
 * every click on the page in the meantime.
 *
 * Re-picking the value that is already active is an everyday action (choose
 * "Badung" while "Badung" is already filtered), so it must not start a
 * navigation at all.
 *
 * Returns `true` when a navigation was started, so the caller only shows the
 * loading overlay when there is something to wait for.
 */
export function pushIfChanged(
  router: { push: (href: string) => void },
  currentUrl: string,
  nextUrl: string
): boolean {
  if (nextUrl === currentUrl) return false;
  router.push(nextUrl);
  return true;
}
