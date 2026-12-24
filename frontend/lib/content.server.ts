import { normalizeWebsiteCopy, type HomeContent } from "@iris/api-client";
import snapshot from "@/public/content/home-content.snapshot.json";
import { serverEnv } from "@/lib/env.server";

export type HomeContentResult =
  | { source: "live"; data: HomeContent }
  | { source: "snapshot"; data: HomeContent; generatedAt: string };

/**
 * Landing content is rendered on the server: live backend content when the API answers
 * within the timeout, otherwise the generated snapshot (labelled as saved content).
 * The page revalidates on an interval, so visitors never wait on a cold API.
 */
export async function getHomeContent(): Promise<HomeContentResult> {
  try {
    const response = await fetch(`${serverEnv.apiUpstream}/api/v1/content/home`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(serverEnv.contentTimeoutMs),
      next: { revalidate: 300, tags: ["home-content"] },
    });
    if (!response.ok) throw new Error(`content ${response.status}`);
    return { source: "live", data: normalizeWebsiteCopy(await response.json()) as HomeContent };
  } catch {
    const saved = normalizeWebsiteCopy(snapshot) as { metadata: { generated_at: string }; home: HomeContent };
    return { source: "snapshot", data: saved.home, generatedAt: saved.metadata.generated_at };
  }
}
