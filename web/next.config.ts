import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This repo is a monorepo of two apps: the legacy Vite/Base44 reference app at
  // the repo ROOT (its own package.json + package-lock.json) and this Next.js app
  // under `web/`. Next.js walks up looking for a lockfile to infer the workspace
  // root and picked the ROOT one, which is wrong — it made file tracing resolve
  // against the Vite app's dependency tree instead of this app's.
  //
  // Pinning it to this directory silences the "inferred your workspace root"
  // warning AND makes standalone-mode tracing (used by OpenNext) trace from the
  // correct root. See https://nextjs.org/docs/app/api-reference/config/next-config-js/output#caveats
  outputFileTracingRoot: path.join(__dirname),
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co" },
      { protocol: "https", hostname: "*.supabase.in" },
    ],
  },
};

export default nextConfig;
