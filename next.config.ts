import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ["localhost", "127.0.0.1", "192.168.10.252"],
  experimental: {
    optimizePackageImports: ["@phosphor-icons/react"],
  },
  turbopack: {
    root: process.cwd(),
  },
  images: {
    qualities: [75, 90],
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
  outputFileTracingIncludes: {
    "/api/chat": ["./docs/chatbot-faq.md", "./docs/TRIOVO_AI_KNOWLEDGE.md"],
  },
};

export default nextConfig;
