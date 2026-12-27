import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // qualities: Next 16 only serves allowlisted values (default [75]) and silently
  // coerces the rest, which softened the hero. List every quality the site asks for.
  images: { formats: ["image/avif", "image/webp"], minimumCacheTTL: 60 * 60 * 24 * 30, deviceSizes: [480, 640, 750, 828, 1080, 1280, 1600], imageSizes: [64, 96, 160, 256, 384], qualities: [40, 50, 60, 72, 75, 78, 80, 82, 85] },
  // Photos are shrunk in the browser first, so a few MB is plenty.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
};

export default nextConfig;
