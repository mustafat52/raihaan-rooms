import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Photos are shrunk in the browser first, so a few MB is plenty.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
};

export default nextConfig;
