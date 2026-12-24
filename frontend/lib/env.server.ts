
/** Single place for server-side runtime configuration. Never import from client components. */
export const serverEnv = {
  apiUpstream: (process.env.IRIS_API_UPSTREAM ?? "http://127.0.0.1:8000").replace(/\/$/, ""),
  siteUrl: (process.env.IRIS_SITE_URL ?? "https://iris-web-mqgj.onrender.com").replace(/\/$/, ""),
  contentTimeoutMs: 4_000,
};
