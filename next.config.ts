import type { NextConfig } from "next";
import { IMAGE_HOSTS } from "./image-hosts";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  // iframe 삽입은 이 블로그 자신과 포트폴리오에서만 허용
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'self' https://portfolio-mac-gamma.vercel.app",
  },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  experimental: {
    workerThreads: false,
    cpus: 1, // 동시 빌드 수 제한
  },
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    remotePatterns: IMAGE_HOSTS.map((hostname) => ({
      protocol: "https" as const,
      hostname,
    })),
  },
};

export default nextConfig;
