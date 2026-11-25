"use client";

import ShareButton from "./share-button";

interface ArticleShareButtonProps {
  /** Absolute URL to share (e.g. https://bali-kerja.com/artikel/slug). */
  url: string;
  /** Title shown in the share sheet / WhatsApp message. */
  title: string;
  /** Optional description pre-filled in the share message. */
  description?: string;
}

/**
 * Thin client wrapper so the share button can be rendered inside a server
 * page (`/artikel/[slug]`) without pulling the client-only `ShareButton`
 * module directly into the server component tree.
 */
export default function ArticleShareButton({
  url,
  title,
  description,
}: ArticleShareButtonProps) {
  return <ShareButton url={url} title={title} description={description} />;
}
