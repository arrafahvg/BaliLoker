import type { CSSProperties } from "react";
import type { PublicAnnouncement } from "@/lib/repositories/announcement-banners";

/**
 * Announcement marquee — a running-text ticker shown at the very top of the
 * site. Pure CSS scroll animation (no JS), managed from /admin/cms/announcements.
 *
 * This is a plain render component (no "use client") so it can be shared by the
 * public layout (server component) and the admin live preview (client component).
 *
 * The text for `items` is already resolved for the active language by the caller
 * so this stays inert and reusable.
 */

export type MarqueeItem = Pick<PublicAnnouncement, "id" | "text" | "linkUrl" | "speed" | "style">;

// seconds for one full scroll across ~2x the track width
const DURATION: Record<PublicAnnouncement["speed"], string> = {
  slow: "60s",
  normal: "30s",
  fast: "15s",
};

const STYLE_BG: Record<PublicAnnouncement["style"], string> = {
  default: "bg-muted text-foreground border-b border-border",
  highlight: "bg-accent text-accent-foreground border-b border-accent/40",
  urgent: "bg-red-950/10 text-red-800 dark:bg-red-950/30 dark:text-red-300 border-b border-red-300/40",
};

/** Megaphone glyph used as a decorative prefix on each item. */
function PrefixDot() {
  return (
    <span className="mr-2 shrink-0 text-[10px] leading-none" aria-hidden="true">
      ✦
    </span>
  );
}

/**
 * Renders one or more running announcements as a seamless marquee track.
 * `items` order is preserved; if a list is given the banner is generated with
 * an inline style + CSS keyframes (defined in globals.css).
 */
export default function AnnouncementMarquee({ items }: { items: MarqueeItem[] }) {
  if (items.length === 0) return null;

  const speed = items[0]?.speed ?? "normal";
  const duration = DURATION[speed];

  // Build the track: each item repeated once so the -50% translate loops seamlessly.
  const track = (
    <span className="inline-flex items-center gap-6 whitespace-nowrap">
      {items.map((item) => (
        <a
          key={`a-${item.id}`}
          href={item.linkUrl || undefined}
          className={item.linkUrl ? "inline-flex items-baseline gap-1.5 text-sm font-medium underline-offset-2 hover:underline" : "inline-flex items-baseline gap-1.5 text-sm font-medium"}
          target={item.linkUrl ? "_blank" : undefined}
          rel={item.linkUrl ? "noopener noreferrer" : undefined}
        >
          <PrefixDot />
          {/* `text` is sanitized inline-only rich HTML at save time. */}
          <span className="tracking-wide richtext-inline" dangerouslySetInnerHTML={{ __html: item.text }} />
        </a>
      ))}
    </span>
  );

  return (
    <div
      role="status"
      aria-label={items.map((i) => i.text.replace(/<[^>]*>/g, "")).join(" · ")}
      className={`relative w-full overflow-hidden ${STYLE_BG[items[0]?.style ?? "default"]} marquee-reduced`}
    >
      <div
        className="marquee-track flex whitespace-nowrap will-change-transform"
        style={{ "--marquee-duration": duration } as CSSProperties}
      >
        {track}
        <span aria-hidden="true">{track}</span>
      </div>
    </div>
  );
}