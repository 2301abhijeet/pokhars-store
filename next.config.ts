import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,

  async headers() {
    return [
      {
        source: "/images/pokhars-mithila-border.svg",
        headers: [
          { key: "Content-Type", value: "image/svg+xml" },
          { key: "Content-Encoding", value: "gzip" },
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/images/pokhars-product-card-frame-v2.svg",
        headers: [
          { key: "Content-Type", value: "image/svg+xml" },
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },

  // Firebase's redirect helper is served on the same origin as the storefront.
  // This avoids third-party storage restrictions in Chrome and other browsers.
  async rewrites() {
    return [
      {
        source: "/__/auth/:path*",
        destination: `https://${process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "pokhars-store.firebaseapp.com"}/__/auth/:path*`,
      },
    ];
  },
};

export default nextConfig;
