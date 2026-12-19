import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

/** The Android app (https://localhost in its WebView) calls the API with a bearer token. */
const appCors = [
  { key: "Access-Control-Allow-Origin", value: "https://localhost" },
  { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
  { key: "Access-Control-Allow-Headers", value: "Authorization, Content-Type" },
  { key: "Access-Control-Expose-Headers", value: "set-auth-token" },
  { key: "Access-Control-Max-Age", value: "600" },
  { key: "Vary", value: "Origin" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        // Tailwind only processes global CSS; uiarc's CSS modules use :global()
        // selectors the Tailwind loader can't parse.
        condition: { not: { path: /\.module\.css$/ } },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/api/:path*", headers: appCors },
      // Live updates for the Android app (scripts/release-app-update.mjs). latest.json must never be cached
      // stale; each bundle zip has its own name, so it can be.
      {
        source: "/app-updates/:path*",
        headers: [{ key: "Access-Control-Allow-Origin", value: "https://localhost" }, { key: "Vary", value: "Origin" }],
      },
      { source: "/app-updates/latest.json", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;
