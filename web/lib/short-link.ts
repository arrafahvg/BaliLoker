/**
 * Shortens a URL via the free is.gd API (no key required). Returns null on
 * any failure (rate limit, offline, timeout) so callers can fall back to the
 * original URL — shortening is always best-effort.
 */
export async function shortenUrl(url: string, timeoutMs = 4000): Promise<string | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(
      `https://is.gd/create.php?format=json&url=${encodeURIComponent(url)}`,
      { signal: ctrl.signal },
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { shorturl?: string; errormessage?: string };
    return data.shorturl ?? null;
  } catch {
    return null;
  }
}

/** Copies text to the clipboard; returns false when the clipboard is blocked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
