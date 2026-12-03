/** @type {import('next').NextConfig} */

// Allow next/image to optimize images served from the CDN/R2 host (if set) plus
// Unsplash (the demo/seed catalog's image host — real catalogs use R2).
const remotePatterns = [{ protocol: "https", hostname: "images.unsplash.com" }];
try {
  const cdn = process.env.NEXT_PUBLIC_SITE_URL && process.env.S3_FILE_URL;
  if (process.env.S3_FILE_URL) {
    const u = new URL(process.env.S3_FILE_URL);
    remotePatterns.push({ protocol: u.protocol.replace(":", ""), hostname: u.hostname });
  }
  // Medusa's own file host — admin-uploaded images (e.g. hero/promo pictures) are
  // served from Medusa's /static in dev, and from R2 above in prod. Allow it so
  // next/image can render them.
  if (process.env.NEXT_PUBLIC_MEDUSA_URL) {
    const m = new URL(process.env.NEXT_PUBLIC_MEDUSA_URL);
    remotePatterns.push({ protocol: m.protocol.replace(":", ""), hostname: m.hostname, port: m.port || undefined });
  }
  void cdn;
} catch { /* ignore malformed URLs */ }

const nextConfig = {
  reactStrictMode: true,
  // A production build and `next dev` both write to .next and overwrite each
  // other's manifests, which leaves whichever ran first serving 500s until it
  // is restarted. Set NEXT_DIST_DIR to build somewhere else and the two can
  // run side by side; unset, nothing changes.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Standalone output → small production image (only the needed node_modules).
  output: "standalone",
  // Drop console.* (except errors/warnings) from the production client bundle —
  // smaller JS and no dev logging cost in the browser.
  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false,
  },
  images: {
    // Serve modern formats + responsive sizes; product images are local (public/)
    // in dev and move to R2/CDN in prod (remotePatterns above).
    // WebP only. AVIF encodes several times slower than WebP for a few percent
    // of file size, and the optimizer transcodes on the first request for each
    // image at each width — on a one-box deployment that is exactly the wait a
    // shopper sees as "the pictures take forever". The saving was never worth
    // what it cost to produce.
    formats: ["image/webp"],
    // Fewer widths to produce and to keep warm. The grid asks for 50vw/25vw
    // and the cards are never wider than ~640 real pixels; the default ladder
    // climbs to 3840 and multiplies the work for sizes nothing requests.
    deviceSizes: [360, 480, 640, 828, 1080, 1440, 1920],
    imageSizes: [96, 160, 240, 320],
    // The optimizer defaults to a 60-second cache, so the browser re-fetched
    // every product shot roughly once a minute — which is what made the grid
    // feel slow on every visit even though the files are tiny. Product images
    // only change on a deploy, and a deploy is a fresh container with an empty
    // optimizer cache, so a long TTL is safe: 30 days.
    minimumCacheTTL: 2592000,
    remotePatterns,
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.API_URL || "http://localhost:4000"}/api/:path*`,
      },
    ];
  },
  async headers() {
    // Origin the browser calls Medusa on (needed in connect-src so store API
    // fetches aren't blocked once CSP is enforced).
    let medusaOrigin = "";
    try { if (process.env.NEXT_PUBLIC_MEDUSA_URL) medusaOrigin = new URL(process.env.NEXT_PUBLIC_MEDUSA_URL).origin; } catch { /* ignore */ }

    // Content Security Policy — the strongest mitigation against XSS/data
    // exfiltration. 'unsafe-inline' stays for scripts/styles because Next.js
    // hydration and framer-motion inject inline; everything else is allowlisted.
    // ENFORCED (validated against a production build). 'unsafe-eval' is added in
    // development only (webpack/HMR needs it); production bundles don't eval.
    const csp = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "style-src 'self' 'unsafe-inline'",
      `script-src 'self' 'unsafe-inline' ${process.env.NODE_ENV !== "production" ? "'unsafe-eval'" : ""} https://www.googletagmanager.com https://connect.facebook.net`.replace(/\s+/g, " ").trim(),
      `connect-src 'self' ${medusaOrigin} https://www.google-analytics.com https://region1.google-analytics.com https://*.ingest.sentry.io https://connect.facebook.net`.replace(/\s+/g, " ").trim(),
      "frame-src 'self'",
      "form-action 'self'",
      "upgrade-insecure-requests",
    ].join("; ");

    const securityHeaders = [
      // Force HTTPS for 2 years incl. subdomains (only sent over https).
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
      // Anti-clickjacking — the storefront is never meant to be framed.
      { key: "X-Frame-Options", value: "DENY" },
      // Stop MIME sniffing (drive-by content-type attacks).
      { key: "X-Content-Type-Options", value: "nosniff" },
      // Don't leak full URLs (with query) to other origins.
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      // Turn off powerful features the store doesn't use.
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
      // Enforced CSP (see note above).
      { key: "Content-Security-Policy", value: csp },
    ];

    // Everything under /public was served with `max-age=0`, so the browser
    // re-downloaded the fonts, the studio backdrops and the raw product files
    // on every single navigation. That is the real reason the site felt heavy:
    // not the file sizes, but that nothing was ever kept. These are all baked
    // into the image and only change on a deploy, so they can be cached hard.
    const immutable = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
    const assetRules = [
      // Fonts and the generated plates never change without a filename change.
      { source: "/fonts/:path*", headers: immutable },
      { source: "/backdrops/:path*", headers: immutable },
      { source: "/hero/:path*", headers: immutable },
      // Product photos can be swapped in place, so serve them instantly from
      // cache but revalidate in the background: a day fresh, a month of
      // stale-while-revalidate behind it.
      { source: "/products/:path*", headers: [
        { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=2592000" },
      ] },
    ];

    // The pages that handle somebody's money must always be the build that is
    // live, never a copy of an older one. Next prerenders them and labels the
    // result `s-maxage=31536000`, which invites every proxy between here and
    // the shopper to keep it for a year — and a shopper holding one of those
    // was still running a build whose checkout totals had a bug in them, long
    // after the fix was deployed. Nothing about these pages is worth caching:
    // they are a shell that fetches its own prices.
    const alwaysFresh = [{ key: "Cache-Control", value: "no-store, must-revalidate" }];
    const liveRules = ["checkout", "cart", "account", "auth"].flatMap(seg => [
      { source: `/:lang(mn|en)/${seg}`, headers: alwaysFresh },
      { source: `/:lang(mn|en)/${seg}/:path*`, headers: alwaysFresh },
    ]);

    return [...assetRules, ...liveRules, { source: "/:path*", headers: securityHeaders }];
  },
};

// Wrap with Sentry only when a DSN is configured, so builds without Sentry are
// completely unaffected (no source-map step, no runtime overhead).
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  const { withSentryConfig } = require("@sentry/nextjs");
  module.exports = withSentryConfig(nextConfig, {
    silent: true,
    org: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT,
    // Source maps upload only when an auth token is present (CI/prod).
    authToken: process.env.SENTRY_AUTH_TOKEN,
  });
} else {
  module.exports = nextConfig;
}
