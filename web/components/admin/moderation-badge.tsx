"use client";

import { useEffect, useState } from "react";
import { getPendingReviewCountAction } from "@/app/admin/(dashboard)/actions";

const BASE_TITLE = "Admin — BaliKerja";

/**
 * Live alert badge (spec §79): shows the pending-review job count next to the
 * Moderation nav item and in the browser tab title. Polls every 60 s; hidden
 * when there is nothing to review.
 */
export default function ModerationBadge() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      getPendingReviewCountAction()
        .then((c) => {
          if (alive) setCount(c);
        })
        .catch(() => {});
    load();
    const id = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (count === null) return;
    document.title = count > 0 ? `(${count}) ${BASE_TITLE}` : BASE_TITLE;
  }, [count]);

  if (count === null || count <= 0) return null;
  return (
    <span
      aria-label={`${count} jobs awaiting review`}
      className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white"
    >
      {count}
    </span>
  );
}
