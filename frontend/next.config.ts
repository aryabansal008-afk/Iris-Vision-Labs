import type { NextConfig } from "next";

const upstream = (process.env.IRIS_API_UPSTREAM ?? "http://127.0.0.1:8000").replace(/\/$/, "");
const isProd = process.env.NODE_ENV === "production";

// MediaPipe runs self-hosted WASM, so 'wasm-unsafe-eval' is required; everything else stays same-origin.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  ...(isProd ? [{ key: "Content-Security-Policy", value: csp }] : []),
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Camera for positioning checks and microphone for spoken distance responses, this origin only.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/service-worker.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/" }] },
    ];
  },
  async redirects() {
    // The standalone acuity pilot at /scan is now the first module of the guided assessment.
    return [{ source: "/scan", destination: "/assess", permanent: false }];
  },
  async rewrites() {
    return [{ source: "/api/backend/:path*", destination: `${upstream}/:path*` }];
  },
};

export default nextConfig;
