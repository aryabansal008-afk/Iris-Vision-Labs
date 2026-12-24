import type { MetadataRoute } from "next";
import { serverEnv } from "@/lib/env.server";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/scan", "/insights", "/login"].map((path) => ({ url: `${serverEnv.siteUrl}${path}`, changeFrequency: "weekly", priority: path === "" ? 1 : 0.6 }));
}
