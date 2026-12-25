import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: { formats: ["image/avif", "image/webp"], minimumCacheTTL: 60 * 60 * 24 * 30, deviceSizes: [480, 640, 750, 828, 1080, 1280, 1600], imageSizes: [64, 96, 160, 256, 384] },
  // Photos are shrunk in the browser first, so a few MB is plenty.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
};

export default nextConfig;
