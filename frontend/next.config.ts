import type { NextConfig } from "next";
import { serverConfig } from "./src/lib/config";
import { PROXY_LIMITS } from "./src/lib/constants";

// Rewrites and headers are fixed when the app is built, so BACKEND_URL and HTTPS_ONLY are
// build-time settings (Docker passes them as build arguments).
const { isDev, backendUrl, httpsOnly, standaloneOutput } = serverConfig;

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(httpsOnly ? ["upgrade-insecure-requests"] : []),
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  ...(standaloneOutput ? { output: "standalone" as const } : {}),
  experimental: {
    // Because src/proxy.ts exists, Next copies every request body, /api uploads included, and
    // stops copying at 10 MB by default. A larger PDF reached the backend cut short and the
    // upload died with "socket hang up". The limit must cover the largest upload.
    proxyClientMaxBodySize: PROXY_LIMITS.MAX_BODY_BYTES,
    // The rewrite to the backend gives up after 30 s by default; a 25 MB upload on a slow
    // connection plus the write to storage can take longer.
    proxyTimeout: PROXY_LIMITS.TIMEOUT_MS,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The browser never sees the backend URL: it calls /api/* on our own origin and Next.js
  // forwards it, so the httpOnly session cookie stays first-party and CORS stays closed.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backendUrl}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
