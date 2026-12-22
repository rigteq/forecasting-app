import type { NextConfig } from "next";

// const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || "https://forecasting-app-be.onrender.com";
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
console.log("BACKEND_URL:", BACKEND_URL);
const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/backend/:path*",
        destination: `${BACKEND_URL}/:path*`,
      },
    ];
  },
  async headers() {
    const noStoreHeaders = [
      {
        key: "Cache-Control",
        value: "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
      },
      {
        key: "Pragma",
        value: "no-cache",
      },
      {
        key: "Expires",
        value: "0",
      },
    ];
    return [
      {
        source: "/dashboard/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/user-dashboard/:path*",
        headers: noStoreHeaders,
      },
    ];
  },
};

export default nextConfig;
