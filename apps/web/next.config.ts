import path from "node:path";
import type { NextConfig } from "next";

const monorepoRoot = path.resolve(process.cwd(), "../..");

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: monorepoRoot,

  turbopack: {
    root: monorepoRoot,
  },

  transpilePackages: ["@rentpilot/shared"],

  async rewrites() {
    const api =
      process.env.API_INTERNAL_URL ??
      "http://localhost:4000";

    return [
      {
        source: "/api/:path*",
        destination: `${api}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
