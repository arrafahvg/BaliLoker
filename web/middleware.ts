import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const BOT_PROBE_REGEX =
  /(?:\.(?:php|asp|aspx|jsp|env|git|cgi)|(?:wp-admin|wp-includes|wp-content|wlwmanifest|xmlrpc))/i;

/**
 * Guards /admin routes with Supabase session auth.
 * Fast-404s known vulnerability scanner probes before invoking Next.js SSR / Supabase.
 * Public pages skip the Supabase round-trip entirely.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (BOT_PROBE_REGEX.test(pathname)) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: {
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
      },
    });
  }

  if (!pathname.startsWith("/admin")) {
    return NextResponse.next();
  }
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|llms.txt|\\.well-known|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)",
  ],
};
