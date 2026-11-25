"use client";

import { useEffect, useState } from "react";
import { ArrowRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Root-level error boundary for the entire Next.js App Router.
 *
 * Catches errors thrown while rendering layout.tsx / template.tsx and any
 * client-side navigation errors (including `ChunkLoadError` when a JS chunk
 * such as `_next/static/chunks/app/layout-[hash].js` returns 404 on the
 * Vercel edge). Provides a "Try again" button that calls `reset()` to force
 * Next.js to re-render the segment, which usually recovers from transient
 * chunk-load failures.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [attemptedReset, setAttemptedReset] = useState(false);

  // Log the error to console for debugging (only in development).
  useEffect(() => {
    if (process.env.NODE_ENV === "development") {
      console.error("[GlobalError] caught:", error);
    }
  }, [error]);

  const isChunkLoadError =
    error.message.includes("Loading chunk") ||
    error.message.includes("Failed to load resource") ||
    error.message.includes("ChunkLoadError") ||
    (error.digest?.includes("LOAD_CHUNK_FAILED") ?? false);

  return (
    <body>
      <div className="flex min-h-screen flex-col items-center justify-center bg-background text-foreground">
        <div className="space-y-6 p-8 rounded-2xl border border-border bg-card shadow-lg max-w-md text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <RefreshCw className="h-8 w-8 animate-spin" />
          </div>
          <h2 className="text-2xl font-bold">Something went wrong</h2>
          <p className="text-muted-foreground">
            {isChunkLoadError
              ? "A required page asset failed to load. This is usually temporary — try refreshing."
              : "An unexpected error occurred while loading the page."}
          </p>

          <Button
            onClick={() => {
              setAttemptedReset(true);
              reset();
            }}
            className="w-full"
          >
            {attemptedReset ? "Reloading…" : <><ArrowRight className="mr-2 h-4 w-4" /> Try again</>}
          </Button>

          <button
            onClick={() => window.location.reload()}
            className="mt-3 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            Full page refresh
          </button>
        </div>
      </div>
    </body>
  );
}
