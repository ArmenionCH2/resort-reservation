import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The reservation flow is session-based on every route, so it stays dynamic.
  cacheComponents: false,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
};

export default nextConfig;
