import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["@prisma/client", "prisma", "exceljs"],
  experimental: {
    serverActions: {
      bodySizeLimit: "12mb",
    },
  },
  async rewrites() {
    return {
      beforeFiles: [{ source: "/uploads/:kind/:name", destination: "/api/dosya/:kind/:name" }],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
