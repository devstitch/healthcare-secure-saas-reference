import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  reactStrictMode: true,
  compiler: {
    // H14 — strip console.* from production client/server bundles.
    removeConsole: process.env.NODE_ENV === "production",
  },
};

export default nextConfig;
