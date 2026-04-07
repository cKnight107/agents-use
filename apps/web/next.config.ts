import type { NextConfig } from "next";

const productApiBaseUrl = (process.env.PRODUCT_API_BASE_URL ?? "http://127.0.0.1:3001").replace(
  /\/$/,
  ""
);

const allowedDevOrigins = ["192.168.3.211", "192.168.3.214"];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  allowedDevOrigins,
  transpilePackages: ["@agents-use/shared", "@agents-use/ai-sdk"],
  async rewrites() {
    return [
      {
        source: "/api/agent-entries/:path*",
        destination: `${productApiBaseUrl}/api/agent-entries/:path*`
      },
      {
        source: "/api/agent-entries",
        destination: `${productApiBaseUrl}/api/agent-entries`
      },
      {
        source: "/api/runs/:path*",
        destination: `${productApiBaseUrl}/api/runs/:path*`
      },
      {
        source: "/api/runtime/:path*",
        destination: `${productApiBaseUrl}/api/runtime/:path*`
      }
    ];
  }
};

export default nextConfig;
