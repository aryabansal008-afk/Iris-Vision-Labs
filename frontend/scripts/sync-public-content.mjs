import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const apiBase = (process.env.IRIS_CONTENT_API_BASE ?? "http://127.0.0.1:3000/api/backend/api/v1").replace(/\/$/, "");
const homeOutput = resolve(projectRoot, "public/content/home-content.snapshot.json");
const insightsOutput = resolve(projectRoot, "public/content/insights-content.snapshot.json");

async function read(path) {
  const response = await fetch(`${apiBase}${path}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Public content snapshot request failed (${response.status}): ${path}`);
  return response.json();
}

const [home, categories, featured, firstPage] = await Promise.all([
  read("/content/home"),
  read("/insights/categories"),
  read("/insights/featured"),
  read("/insights/articles?page=1&page_size=50"),
]);

const remainingPages = await Promise.all(Array.from({ length: Math.max(0, firstPage.pages - 1) }, (_, index) =>
  read(`/insights/articles?page=${index + 2}&page_size=50`),
));
const articles = [...firstPage.items, ...remainingPages.flatMap((page) => page.items)];

if (categories.length !== 8 || articles.length !== firstPage.total || firstPage.total < 8) {
  throw new Error(`Snapshot completeness check failed: ${categories.length} categories, ${articles.length}/${firstPage.total} articles.`);
}

const details = Object.fromEntries(await Promise.all(articles.map(async (article) => {
  const detail = await read(`/insights/articles/${encodeURIComponent(article.slug)}`);
  if (typeof detail.medical_review_status !== "string" || !detail.medical_review_status.trim()) {
    throw new Error(`Refusing snapshot: article ${article.slug} has no medical review disclosure.`);
  }
  if (detail.medical_review_status === "medically_reviewed" &&
      (detail.review_status !== "approved" || !detail.reviewed_at)) {
    throw new Error(`Refusing snapshot: article ${article.slug} claims medical review without approval metadata.`);
  }
  if (!Array.isArray(detail.sources) || !detail.sources.length) {
    throw new Error(`Refusing snapshot: article ${article.slug} has no source references.`);
  }
  return [article.slug, detail];
})));

const metadata = {
  generated_at: new Date().toISOString(),
  source: "FastAPI public content endpoints backed by Neon PostgreSQL",
  content_version: home.content_version,
  article_total: firstPage.total,
  category_total: categories.length,
  freshness_note: "Offline copy; reconnect for current backend content.",
};

await mkdir(dirname(homeOutput), { recursive: true });
await Promise.all([
  writeFile(homeOutput, `${JSON.stringify({ metadata, home }, null, 2)}\n`, "utf8"),
  writeFile(insightsOutput, `${JSON.stringify({ metadata, categories, featured, articles, details }, null, 2)}\n`, "utf8"),
]);
console.log(`Saved backend content version ${home.content_version}: home; ${categories.length} categories, ${firstPage.total} articles and ${Object.keys(details).length} sourced details.`);
