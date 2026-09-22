import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Server-side Supabase client bound to the request cookies (anon key).
 * Use in Server Components, Server Actions and Route Handlers.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component — safe to ignore when the
            // middleware refreshes sessions.
          }
        },
      },
    },
  );
}

/**
 * Request-independent anon client for **public, RLS-protected reads** that run
 * inside `unstable_cache` scopes. `cookies()` is a dynamic data source and is
 * forbidden inside a cache scope, so these reads cannot use `createClient()`.
 *
 * Public read-only queries never depend on the user session (RLS exposes the
 * same published rows to everyone), so no cookie binding is needed. Writes and
 * session-aware reads must keep using `createClient()` / `supabaseAdmin`.
 */
export function createPublicReadClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return [];
        },
        setAll() {
          // Read-only usage: never sets auth cookies server-side.
        },
      },
    },
  );
}
