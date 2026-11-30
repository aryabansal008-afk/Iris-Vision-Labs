import type { HomeContent, InsightArticle, InsightArticleDetail, InsightCategory } from "@iris/api-client";
import { normalizeWebsiteCopy } from "@iris/api-client";

export type PublicInsightsSnapshot = {
  metadata: { generated_at: string; content_version: number; freshness_note: string };
  categories: InsightCategory[];
  featured: InsightArticle;
  articles: InsightArticle[];
  details: Record<string, InsightArticleDetail>;
};

export async function loadHomeSnapshot(): Promise<{ metadata: { generated_at: string }; home: HomeContent }> {
  const response = await fetch("/content/home-content.snapshot.json", { cache: "force-cache" });
  if (!response.ok) throw new Error("Saved public landing content is unavailable.");
  const snapshot = normalizeWebsiteCopy(await response.json()) as { metadata: { generated_at: string }; home: HomeContent };
  notifySnapshotUse();
  return snapshot;
}

export async function loadInsightsSnapshot(): Promise<PublicInsightsSnapshot> {
  const response = await fetch("/content/insights-content.snapshot.json", { cache: "force-cache" });
  if (!response.ok) throw new Error("Saved public Insights content is unavailable.");
  const snapshot = normalizeWebsiteCopy(await response.json()) as PublicInsightsSnapshot;
  notifySnapshotUse();
  return snapshot;
}

function notifySnapshotUse() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("iris-public-snapshot"));
}

export function filterSnapshotArticles(
  snapshot: PublicInsightsSnapshot,
  { category, query, page, pageSize }: { category: string; query: string; page: number; pageSize: number },
) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filtered = snapshot.articles.filter((article) =>
    (!category || article.category?.slug === category)
    && (!normalizedQuery || `${article.title} ${article.summary}`.toLocaleLowerCase().includes(normalizedQuery)));
  const pages = Math.ceil(filtered.length / pageSize);
  return {
    items: filtered.slice((page - 1) * pageSize, page * pageSize),
    total: filtered.length,
    pages,
  };
}
