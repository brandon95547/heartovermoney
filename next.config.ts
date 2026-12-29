import type { NextConfig } from "next";
import { MAX_REQUEST_BYTES } from "./src/lib/picture-rules";

// Tells search engines to leave a page out of their results.
const noindex = [{ key: "X-Robots-Tag", value: "noindex" }];

const nextConfig: NextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  // No development badge: wherever it sits it covers a control (the bottom navigation, the
  // back arrow, or Profile's settings gear). Build errors still show in the overlay.
  devIndicators: false,
  partialPrefetching: true,
  // AVIF is about a quarter smaller than WebP here; a browser without it gets WebP.
  images: { formats: ["image/avif", "image/webp"] },
  // Lots moved from /auction/:id to /auctions/:id, beside the new Auctions page.
  async redirects() {
    return [{ source: "/auction/:id", destination: "/auctions/:id", permanent: true }];
  },
  // Account forms and the cart are no use in search results, and `?next=` gives each form an
  // address per page that links to it, which Google reads as duplicates. Membership itself is
  // worth finding, so only its `?next=` copies are left out.
  async headers() {
    return [
      { source: "/signin", headers: noindex },
      { source: "/signup", headers: noindex },
      { source: "/reset-password/:path*", headers: noindex },
      { source: "/cart", headers: noindex },
      { source: "/membership", has: [{ type: "query", key: "next" }], headers: noindex },
    ];
  },
  experimental: {
    // A picture form sends more than the defaults: 1 MB for a Server Action, and 10 MB for a
    // request that passes through src/proxy.ts, which cuts off the rest without an error.
    serverActions: { bodySizeLimit: MAX_REQUEST_BYTES },
    proxyClientMaxBodySize: MAX_REQUEST_BYTES,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
