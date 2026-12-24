import type { MetadataRoute } from "next";
import { serverEnv } from "@/lib/env.server";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/reports/", "/monitor", "/dev/"] }],
    sitemap: `${serverEnv.siteUrl}/sitemap.xml`,
  };
}
