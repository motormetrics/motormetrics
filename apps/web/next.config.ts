import { withBotId } from "botid/next/config";
import type { NextConfig } from "next";
import { withWorkflow } from "workflow/next";

// Removed or renamed pages that still hold search impressions; each points at
// the closest page that replaced it.
const LEGACY_PATH_REDIRECTS = [
  ["/coe/trends", "/coe/results"],
  ["/coe/bidding", "/coe"],
  ["/cars/costs", "/cars/arf"],
  ["/blog/understanding-coe-system-singapore", "/learn/coe"],
  [
    "/blog/electric-vehicles-dominate-singapore-market-february-2026",
    "/blog/electric-vehicles-capture-majority-share-in-february-2026",
  ],
  [
    "/blog/electric-vehicles-lead-singapore-market-october-2025",
    "/blog/electric-vehicles-dominate-singapore-october-2025",
  ],
  [
    "/blog/singapores-automotive-pulse-unpacking-october-2025-car-registration-trends",
    "/blog/electric-vehicles-dominate-singapore-october-2025",
  ],
  [
    "/blog/singapores-car-market-august-2025-analysis",
    "/blog/electric-vehicles-surge-in-singapore-august-2025",
  ],
  // Added 2026-10-29, review 2027-10-29: the page moved into the blog.
  ["/coe/category-merger", "/blog/lta-coe-category-merger-proposal"],
  // Added 2026-11-18, review 2027-11-18: folded into the pages they
  // overlapped. Query strings carry over, and both destinations read the old
  // pages' parameters.
  ["/coe/premiums", "/coe/results"],
  ["/cars/registrations", "/cars"],
  // Added 2026-11-19, review 2027-11-19: the fuel type and vehicle type pages
  // were folded into New registrations, which breaks the same figures down by
  // either. Electric goes first so it wins over the fuel type catch-all;
  // `:type*` covers the index and every detail page.
  ["/cars/fuel-types/electric", "/cars/electric-vehicles"],
  ["/cars/fuel-types/:type*", "/cars?dimension=fuelType"],
  ["/cars/vehicle-types/:type*", "/cars?dimension=vehicleType"],
  // Added 2026-12-25, review 2027-12-25: the post's slug changed after it was
  // published, and the first one was left returning 404.
  [
    "/blog/bev-share-hits-65-as-fleet-shrinks-by-2-372-cars",
    "/blog/fleet-shrinks-as-bev-share-rises-to-65",
  ],
  // Added 2026-12-25, review 2027-12-25: these posts gave the electric share of
  // electric, petrol-electric and diesel-electric cars as the share of all new
  // cars. The page has the right share for every month.
  [
    "/blog/singapore-ev-adoption-surges-to-new-highs-in-march-2026",
    "/cars/electric-vehicles",
  ],
  [
    "/blog/singapore-electric-vehicle-adoption-surges-in-april-2026",
    "/cars/electric-vehicles",
  ],
  [
    "/blog/singapore-electric-vehicle-adoption-surges-in-may-2026",
    "/cars/electric-vehicles",
  ],
  [
    "/blog/singapore-electric-vehicle-registrations-surge-in-june-2026",
    "/cars/electric-vehicles",
  ],
  [
    "/blog/singapore-ev-market-growth-trends-july-2026",
    "/cars/electric-vehicles",
  ],
  // Added 2026-12-25, review 2027-12-25: the monthly COE posts, October 2025 to
  // August 2026. The page has every premium they reported.
  ["/blog/october-2025-coe-bidding-premiums-ease", "/coe/results"],
  [
    "/blog/singapore-coe-premiums-show-mixed-trends-november-2025",
    "/coe/results",
  ],
  ["/blog/december-2025-coe-cat-a-surges-cat-b-plunges", "/coe/results"],
  [
    "/blog/singapore-coe-premiums-climb-in-january-2026-bidding-rounds",
    "/coe/results",
  ],
  ["/blog/coe-premiums-diverge-in-february-2026-results", "/coe/results"],
  ["/blog/march-2026-coe-premiums-climb-across-all-categories", "/coe/results"],
  ["/blog/april-2026-coe-premiums-rise-as-demand-intensifies", "/coe/results"],
  ["/blog/singapore-coe-premiums-rise-in-may-2026", "/coe/results"],
  ["/blog/singapore-coe-premiums-soften-in-june-2026", "/coe/results"],
  ["/blog/singapore-coe-premiums-soften-in-july-2026", "/coe/results"],
  [
    "/blog/singapore-coe-premiums-rise-across-most-classes-august-2026",
    "/coe/results",
  ],
] as const;

// The Neon Realtime endpoint CoeResultsLive opens a WebSocket to. It differs
// per Neon branch, so it comes from the environment rather than a fixed host.
// The Neon integration sets NEON_REALTIME_URL with no NEXT_PUBLIC_ twin, so
// `env` below inlines it into the client bundle under its own name.
const NEON_REALTIME_URL = process.env.NEON_REALTIME_URL ?? "";
// Always wss: the client opens a socket even when the URL is https, and an
// https source in connect-src does not allow it.
const NEON_REALTIME_ORIGIN = NEON_REALTIME_URL
  ? `wss://${new URL(NEON_REALTIME_URL).host}`
  : "";

// Static CSP, not nonce-based: a nonce needs a per-request render, which
// would pull every page out of the static shell. vercel.live and pusher
// serve the preview toolbar; cartocdn serves the EV charging map's styles,
// tiles and glyphs. The admin media uploader sends files to the Blob API and
// reads local video metadata from blob: URLs. React needs 'unsafe-eval' for
// its development debugging.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://vercel.live",
  "style-src 'self' 'unsafe-inline' https://vercel.live",
  "img-src 'self' blob: data: https://assets.motormetrics.app https://*.blob.vercel-storage.com https://images.unsplash.com https://*.basemaps.cartocdn.com https://vercel.live https://vercel.com",
  "font-src 'self' data: https://vercel.live https://assets.vercel.com",
  `connect-src 'self' https://basemaps.cartocdn.com https://*.basemaps.cartocdn.com https://vercel.live https://vercel.com/api/blob/ wss://ws-us3.pusher.com ${NEON_REALTIME_ORIGIN}`.trimEnd(),
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "frame-src https://vercel.live",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  reactCompiler: true,
  env: { NEON_REALTIME_URL },
  cacheComponents: true,
  // The social race workflow copies this Remotion bundle into Vercel Sandbox
  // from its step function; `pnpm remotion:bundle` builds it in prebuild.
  // The generated-post workflow sends the house modules and fonts instead,
  // for the Sandbox to bundle with the scene Opus wrote.
  outputFileTracingIncludes: {
    "/.well-known/workflow/v1/flow": [
      "./.remotion/**/*",
      "./src/remotion/typography.tsx",
      "./src/remotion/motion.tsx",
      "./assets/fonts/Geist-*.ttf",
      "./assets/music/track-*.mp3",
    ],
  },
  partialPrefetching: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "assets.motormetrics.app",
        pathname: "/logos/**",
      },
      {
        protocol: "https",
        hostname: "**.blob.vercel-storage.com",
        pathname: "/logos/**",
      },
      {
        protocol: "https",
        hostname: "**.blob.vercel-storage.com",
        pathname: "/posts/hero/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  logging: {
    fetches: {
      fullUrl: true,
    },
    browserToTerminal: "warn",
  },
  experimental: {
    agentUpgrade: "latest",
    mcpServer: true,
    requestInsights: true,
    turbopackFileSystemCacheForBuild: true,
    turbopackLazyDynamicImports: true,
    turbopackRustReactCompiler: true,
    typedEnv: true,
  },
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [
      ...LEGACY_PATH_REDIRECTS.map(([source, destination]) => ({
        source,
        destination,
        permanent: true,
      })),
      {
        source: "/instagram",
        destination: "https://www.instagram.com/motormetrics",
        permanent: false,
      },
      {
        source: "/telegram",
        destination: "https://t.me/motormetrics",
        permanent: false,
      },
      {
        source: "/github",
        destination: "https://github.com/motormetrics",
        permanent: false,
      },
      {
        source: "/x",
        destination: "https://x.com/motormetricsapp",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "api.motormetrics.app" }],
        destination: "/api/v1/:path*",
      },
      {
        source: "/ingest/static/:path*",
        destination: "https://eu-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/array/:path*",
        destination: "https://eu-assets.i.posthog.com/array/:path*",
      },
      {
        source: "/ingest/:path*",
        destination: "https://eu.i.posthog.com/:path*",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Content-Security-Policy",
            value: CONTENT_SECURITY_POLICY,
          },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(self), browsing-topics=()",
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
    ];
  },
};

export default withWorkflow(withBotId(nextConfig));
