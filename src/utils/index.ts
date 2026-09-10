export function createPageUrl(pageName: string) {
    return '/' + pageName.replace(/ /g, '-');
}

/**
 * Format the "posted x ago" label with hour granularity.
 * Uses job.publishedAt (ISO date) when available, otherwise falls back to publishedDaysAgo.
 */
export function formatPostedTime(job, lang = "id") {
  let hoursAgo;
  if (job?.publishedAt) {
    const published = new Date(job.publishedAt);
    if (!isNaN(published.getTime())) {
      hoursAgo = (Date.now() - published.getTime()) / 3600000;
    }
  }
  if (hoursAgo === undefined) {
    const days = Number(job?.publishedDaysAgo ?? 0);
    hoursAgo = days * 24;
  }

  if (hoursAgo < 1) {
    return lang === "id" ? "Kurang dari 1 jam lalu" : "Less than 1 hour ago";
  }
  if (hoursAgo < 24) {
    const h = Math.floor(hoursAgo);
    return lang === "id" ? `${h} jam yang lalu` : `${h} hour${h > 1 ? "s" : ""} ago`;
  }
  const d = Math.floor(hoursAgo / 24);
  return lang === "id" ? `${d} hari lalu` : `${d} day${d > 1 ? "s" : ""} ago`;
}