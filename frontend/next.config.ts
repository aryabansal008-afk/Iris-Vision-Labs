import type { NextConfig } from "next";

const upstream = process.env.IRIS_API_UPSTREAM ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/backend/:path*",
        destination: `${upstream}/:path*`,
      },
    ];
  },
};

export default nextConfig;
