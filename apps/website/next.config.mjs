// import createMDX from "@next/mdx";

// /** @type {import('next').NextConfig} */
// const nextConfig = {
//   pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],

//   experimental: {
//     mdxRs: true,
//   },

//   images: {
//     domains: ["res.cloudinary.com"],
//     remotePatterns: [
//       {
//         protocol: "https",
//         hostname: "**",
//       },
//     ],
//   },
// };

// const withMDX = createMDX({});

// export default withMDX(nextConfig);

import createMDX from "@next/mdx";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const BOARD_ROUTE_PATTERN =
  "cambridge|edexcel-uk|edexcel-ial|aqa|ocr|wjec";

const production = process.env.NODE_ENV === "production";
// A pilot rehearsal: the pilot switch is set on a build that isn't production.
const rehearsal = !production && !!process.env.PHYSICS_9702_PILOT;

// The same rule as src/lib/analytics/policy.ts, which this file can't import.
// A test keeps the two the same. Outside it the site's own /ingest address
// leads nowhere, so a local build can't reach the provider even by mistake.
const analyticsLive =
  process.env.NODE_ENV !== "test" &&
  !!process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim() &&
  (production || (!rehearsal && process.env.NEXT_PUBLIC_ENABLE_DEV_ANALYTICS === "true"));

// A rehearsal is opened on the computer running it. `next dev -H 0.0.0.0`
// would let other devices on the same network open the development server, so
// they are let in only when that is asked for, on a network the owner has
// approved for a supervised test.
const lanDevices = rehearsal && process.env.PILOT_ALLOW_LAN === "1";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The browser can't read the pilot switch, and must also know to report nothing.
  env: {
    NEXT_PUBLIC_PILOT_REHEARSAL: rehearsal ? "1" : "",
    // What `pnpm pilot:dev` chose for this rehearsal, so the page shows what the server will do.
    // Empty anywhere else, which leaves reports and sign-in exactly as they always were.
    NEXT_PUBLIC_PILOT_REPORTS: rehearsal ? (process.env.PILOT_REPORTS ?? "") : "",
    NEXT_PUBLIC_PILOT_ACCOUNTS: rehearsal ? (process.env.PILOT_ACCOUNTS ?? "") : "",
  },
  ...(lanDevices && { allowedDevOrigins: ["192.168.*.*", "10.*.*.*"] }),
  // Next's badge covers buttons at phone width.
  ...(rehearsal && { devIndicators: false }),
  output: "standalone",
  // Only the `stale-while-revalidate` Next writes in Cache-Control, which was a year. It must not
  // outlast the few minutes a hidden lesson may still be seen: docs/CLOUDFLARE.md, "Page cache".
  expireTime: 300,
  // Bypass dev bundles that older builds marked immutable for a year.
  deploymentId: process.env.NODE_ENV === "development" ? "local" : undefined,
  outputFileTracingRoot: path.join(__dirname, "../.."),
  outputFileTracingIncludes: { "/*": ["../../tools/figures/kit/glyphs/*.json"] },
  serverExternalPackages: [
    "@ralevel/figures",
    "@blocknote/core",
    "@blocknote/react",
    "@blocknote/mantine",
  ],
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],

  experimental: {
    mdxRs: false,
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "img.clerk.com",
      },
      {
        protocol: "https",
        hostname: "images.clerk.dev",
      },
      {
        protocol: "https",
        hostname: "cdn.discordapp.com",
      },
      {
        protocol: "https",
        hostname: "i.pravatar.cc",
      },
      {
        protocol: "https",
        hostname: "ui-avatars.com",
      },
    ],
  },

  async redirects() {
    return [
      {
        source: "/ads.txt",
        destination: "https://srv.adstxtmanager.com/19390/ralevel.com",
        permanent: true,
      },
      {
        source: "/forms",
        destination: "/apply",
        permanent: true,
      },
      {
        source: "/forms/:path*",
        destination: "/apply/:path*",
        permanent: true,
      },
      {
        source: "/boards",
        destination: "/notes",
        permanent: true,
      },
      {
        source: "/home",
        destination: "/notes",
        permanent: true,
      },
      // Only the old index. Every course, chapter and lesson stays under /learn.
      {
        source: "/learn",
        destination: "/notes",
        permanent: false,
      },
      {
        source: `/:board(${BOARD_ROUTE_PATTERN})`,
        destination: "/learn/:board",
        permanent: true,
      },
      {
        source: `/:board(${BOARD_ROUTE_PATTERN})/:path*`,
        destination: "/learn/:board/:path*",
        permanent: true,
      },
    ];
  },

  async rewrites() {
    // Lists keep `?page=2` as their address, answered by a page built ahead of time (src/lib/paged.ts).
    const page = [{ type: "query", key: "page", value: "(?<page>[2-9]|[1-9]\\d{1,2})" }];
    const beforeFiles = [
      { source: "/blogs", has: page, destination: "/blogs/page/:page" },
      { source: "/author", has: page, destination: "/author/page/:page" },
      { source: "/author/:slug", has: page, destination: "/author/:slug/page/:page" },
    ];
    if (!analyticsLive) return { beforeFiles };
    const afterFiles = [
      {
        source: "/ingest/static/:path*",
        destination: "https://eu-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/:path*",
        destination: "https://eu.i.posthog.com/:path*",
      },
    ];
    return { beforeFiles, afterFiles };
  },

  // Required to support PostHog trailing slash API requests
  skipTrailingSlashRedirect: true,

  async headers() {
    const clerkOrigins = [
      "https://*.clerk.accounts.dev",
      "https://clerk.ralevel.com",
    ].join(" ");

    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-eval' 'unsafe-inline' https://js.stripe.com ${clerkOrigins} https://challenges.cloudflare.com`,
      `style-src 'self' 'unsafe-inline' ${clerkOrigins}`,
      "img-src 'self' https: data: https://img.clerk.com https://images.clerk.dev",
      "font-src 'self' https: data:",
      `connect-src 'self' https: ${clerkOrigins}`,
      "worker-src 'self' blob:",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      `frame-src 'self' https://js.stripe.com ${clerkOrigins} https://challenges.cloudflare.com`,
    ].join("; ");

    return [
      // Let Next manage immutable production chunks and uncached dev bundles.
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: csp,
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains; preload",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), gyroscope=(), accelerometer=()",
          },
          {
            key: "Cross-Origin-Resource-Policy",
            value: "same-origin",
          },
        ],
      },
    ];
  },
};

const withMDX = createMDX();

export default withMDX(nextConfig);
