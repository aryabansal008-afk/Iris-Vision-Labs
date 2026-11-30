export type LiveHealth = {
  status: "ok";
  service: "iris-api";
  version: string;
};

export type Readiness = {
  status: "ready";
  database: "ok";
};

export type HomeContent = {
  slug: "home";
  eyebrow: string;
  headline: string;
  summary: string;
  primary_action: string;
  scan_status: string;
  about_label: string;
  about_title: string;
  about_summary: string;
  insights_label: string;
  insights_title: string;
  insights_summary: string;
  limitation: string;
  footer_brand: string;
  footer_limit: string;
  content_version: number;
  landing: LandingContent;
};

export type LandingContent = {
  nav: { tagline: string; scan: string; scan_href: string; insights: string; insights_href: string; science: string; science_href: string; login: string; login_href: string; start: string };
  hero: { eyebrow: string; headline: string; summary: string; primary: string; primary_href: string; secondary: string; secondary_href: string; limitation: string; status: string; caption: string };
  sections: Array<{ id: string; number: string; eyebrow: string; title: string; body: string; aside?: string; bullets?: string[]; statistic?: { value: string; label: string; source_label: string; source_url: string; published: string } }>;
  walkthrough: { eyebrow: string; title: string; label: string; steps: Array<{ number: string; title: string; body: string }> };
  insights_heading: { eyebrow: string; title: string; description: string; read_label: string };
  intelligence: { eyebrow: string; title: string; body: string; capabilities: string[]; status: string };
  access: { eyebrow: string; title: string; body: string; items: Array<{ title: string; status: string }> };
  articles: Array<{ title: string; summary: string; category: string; href: string; source_name: string; source_url: string; published: string; image: string; image_alt: string }>;
  trust: { eyebrow: string; title: string; items: Array<{ title: string; body: string }> };
  bento: { eyebrow: string; title: string; tiles: Array<{ title: string; body: string; status: string; href: string }> };
  final: { eyebrow: string; title: string; body: string; action: string; action_href: string };
  footer: { brand: string; limitation: string; credit: string; links: Array<{ label: string; href: string }> };
};

export type AuthPrincipal = {
  principal_type: "anonymous" | "guest" | "user";
  is_authenticated: boolean;
  user_id: string | null;
  guest_session_id: string | null;
  username: string | null;
  is_demo: boolean;
  expires_at: string | null;
};

export type AuthMessage = {
  message: string;
  principal: AuthPrincipal;
};

export type ExamSession = {
  id: string;
  status: string;
  module: "near_visual_acuity" | "distance_visual_acuity";
  protocol_key: string;
  protocol_version: number;
  consent_copy: string;
  clinical_validation_status: "not_validated";
  current_eye: "right" | "left" | null;
  is_synthetic: boolean;
  created_at: string;
  completed_at: string | null;
};

export type ExamAction = { message: string; exam: ExamSession };
export type ExamCalibration = {
  display_width_mm: number;
  screen_css_width: number;
  screen_css_height: number;
  viewport_css_width: number;
  viewport_css_height: number;
  device_pixel_ratio: number;
  visual_viewport_scale: number;
  viewing_distance_mm: number;
  device_orientation: "landscape-primary" | "landscape-secondary";
  environment: {
    room_lighting_even: boolean;
    screen_free_of_glare: boolean;
    screen_brightness_at_max: boolean;
    browser_fullscreen: boolean;
  };
  camera_access_granted: boolean;
  camera_relative_position_stable: boolean;
  camera_sample_count: number;
  camera_face_present_fraction: number;
  camera_exposure_in_band: boolean;
};
export type ExamTrial = {
  trial_id: string;
  eye: "right" | "left";
  module: ExamSession["module"];
  optotype: "tumbling_e";
  orientation: "up" | "right" | "down" | "left";
  choices: Array<"up" | "right" | "down" | "left">;
  logmar: number;
  physical_height_mm: number;
  css_height_px: number;
  stroke_width_css_px: number;
  step: number;
  method_version: string;
};
export type ExamReport = {
  report_id: string;
  exam_id: string;
  report_version: string;
  session_status: string;
  is_synthetic: boolean;
  report: Record<string, unknown>;
};
export type MonitorHistoryItem = {
  report_id: string; exam_id: string; report_version: string; module: string;
  session_status: string; is_synthetic: boolean; generated_at: string; event_label: string;
  measurement_quality: string;
  outcomes: Array<{ eye: "right" | "left"; kind: string; value: number | null; unit: string | null; clinical_validation_status: string }>;
};
export type MonitorHistory = { items: MonitorHistoryItem[]; total: number; synthetic_only: boolean };
export type MonitorTrendPoint = { report_id: string; generated_at: string; value: number; unit: "logMAR"; is_synthetic: boolean };
export type MonitorTrends = {
  metric: "visual_acuity_logmar_pilot"; clinical_validation_status: "not_validated"; is_synthetic: boolean;
  right_eye: MonitorTrendPoint[]; left_eye: MonitorTrendPoint[];
  numeric_measurements_available: boolean; unavailable_reason: string | null;
};
export type MonitorPreferences = { locale: string; accessibility_preferences: string[] };
export type ReportRecord = ExamReport & { generated_at: string };
export type ReportQuestion = "visual_acuity_meaning" | "why_inconclusive" | "why_repeat" | "relevant_education";
export type ExamGuide = { protocol_key: string; protocol_version: number; clinical_validation_status: "not_validated"; guide: Record<string, any> };
export type ExamAssistance = { status: "available" | "fallback"; message: string; source_ids: string[]; model_id: string | null; prompt_version: string };
export type IntelligenceResponse = ExamAssistance;

export type InsightCategory = { id: string; slug: string; name: string; description: string | null; article_count: number };
export type InsightSource = { id: string; organization: string; title: string; url: string; published_at: string | null; updated_at: string | null; claim_scope: string | null };
export type InsightArticle = {
  id: string; slug: string; title: string; summary: string;
  category: InsightCategory | null; reading_time_minutes: number; published_at: string;
  reviewed_at: string | null; review_status: string; medical_review_status: "not_medically_reviewed";
  is_featured: boolean; source_count: number;
};
export type InsightArticleDetail = InsightArticle & {
  body: { sections: Array<{ heading: string; paragraphs?: string[]; bullets?: string[] }> };
  sources: InsightSource[]; related: InsightArticle[];
};
export type InsightArticlePage = { items: InsightArticle[]; page: number; page_size: number; total: number; pages: number };
export type InsightAssistance = { status: "available" | "fallback"; message: string; source_references: InsightSource[]; prompt_version: string };

function insightQuery(params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== "") query.set(key, String(value));
  return query.size ? `?${query.toString()}` : "";
}
export const fetchInsightCategories = () => request<InsightCategory[]>("/api/v1/insights/categories");
export const fetchInsightArticles = (params: { category?: string; sort?: "newest" | "title"; page?: number; page_size?: number } = {}) =>
  request<InsightArticlePage>(`/api/v1/insights/articles${insightQuery(params)}`);
export const fetchInsightFeatured = () => request<InsightArticle>("/api/v1/insights/featured");
export const searchInsightArticles = (params: { q: string; category?: string; page?: number; page_size?: number }) =>
  request<InsightArticlePage>(`/api/v1/insights/search${insightQuery(params)}`);
export const fetchInsightArticle = (slug: string) => request<InsightArticleDetail>(`/api/v1/insights/articles/${encodeURIComponent(slug)}`);
export const fetchRecommendedInsights = (params: { article_slug?: string; category?: string; limit?: number }, options?: FetchOptions) =>
  request<InsightArticle[]>(`/api/v1/insights/recommended${insightQuery(params)}`, options);
export const requestInsightAssistance = (slug: string, task: "article_simplification" | "language_accessibility" | "myth_clarification", locale = "en", accessibility_preferences: string[] = []) =>
  request<InsightAssistance>(`/api/v1/insights/articles/${encodeURIComponent(slug)}/assistance`, { method: "POST", body: { task, locale, accessibility_preferences } });

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    request_id: string;
    details?: unknown;
  };
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly requestId: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type FetchOptions = {
  signal?: AbortSignal;
  method?: "GET" | "POST" | "PUT";
  body?: unknown;
  headers?: Record<string, string>;
};
const API_PREFIX = "/api/backend";

async function request<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const response = await fetch(`${API_PREFIX}${path}`, {
    method: options.method ?? "GET",
    headers: {
      Accept: "application/json",
      ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    },
    credentials: "same-origin",
    cache: "no-store",
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    signal: options.signal,
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
    const error = body?.error;
    throw new ApiError(
      error?.message ?? "The IRIS service could not complete this request.",
      response.status,
      error?.code ?? "HTTP_ERROR",
      error?.request_id ?? response.headers.get("x-request-id") ?? "unknown",
    );
  }
  return normalizeWebsiteCopy(await response.json()) as T;
}

/** Keep published copy punctuation consistent without changing URLs or identifiers. */
export function normalizeWebsiteCopy(value: unknown, key = ""): unknown {
  if (typeof value === "string") {
    if (/(?:url|href|slug|_id|^id$|path)$/i.test(key)) return value;
    return value.replaceAll("—", " ").replace(/\s*;\s*/g, ", ").replace(/\s{2,}/g, " ").trim();
  }
  if (Array.isArray(value)) return value.map((item) => normalizeWebsiteCopy(item, key));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([childKey, childValue]) => [childKey, normalizeWebsiteCopy(childValue, childKey)]));
  }
  return value;
}

export const fetchLiveHealth = (options?: FetchOptions) => request<LiveHealth>("/health/live", options);
export const fetchReadiness = (options?: FetchOptions) => request<Readiness>("/health/ready", options);
export const fetchHomeContent = (options?: FetchOptions) => request<HomeContent>("/api/v1/content/home", options);

function readCsrfCookie(): string {
  if (typeof document === "undefined") throw new Error("CSRF cookie is unavailable on the server.");
  const cookie = document.cookie.split("; ").find((item) => item.startsWith("iris_csrf="));
  if (!cookie) throw new Error("Start a guest session before making this request.");
  return decodeURIComponent(cookie.slice("iris_csrf=".length));
}

export const fetchAuthMe = (options?: FetchOptions) => request<AuthPrincipal>("/api/v1/auth/me", options);
export const createGuestSession = (options?: Omit<FetchOptions, "method" | "body" | "headers">) =>
  request<AuthMessage>("/api/v1/auth/guest", { ...options, method: "POST" });
export const login = (username: string, passcode: string, options?: Omit<FetchOptions, "method" | "headers">) =>
  request<AuthMessage>("/api/v1/auth/login", {
    ...options,
    method: "POST",
    body: { username, passcode },
    headers: { "X-CSRF-Token": readCsrfCookie() },
  });
export const logout = (options?: Omit<FetchOptions, "method" | "headers">) =>
  request<AuthMessage>("/api/v1/auth/logout", {
    ...options,
    method: "POST",
    headers: { "X-CSRF-Token": readCsrfCookie() },
  });

function examCsrfHeaders(): Record<string, string> {
  return { "X-CSRF-Token": readCsrfCookie() };
}

export const createExamination = (module: ExamSession["module"]) =>
  request<ExamAction>("/api/v1/examinations", {
    method: "POST",
    body: { module, device_class: "laptop" },
    headers: examCsrfHeaders(),
  });

export const fetchExamGuide = (options?: FetchOptions) => request<ExamGuide>("/api/v1/examinations/protocol", options);
export const fetchExamination = (examId: string, options?: FetchOptions) => request<ExamSession>(`/api/v1/examinations/${examId}`, options);
export const pauseExaminationForRecalibration = (examId: string, reason_code: "camera_position_changed" | "distance_may_have_changed" | "environment_changed" | "display_configuration_changed") =>
  request<ExamAction>(`/api/v1/examinations/${examId}/pause`, { method: "POST", body: { reason_code }, headers: examCsrfHeaders() });
export const requestExamAssistance = (examId: string, task: "exam_assistance" | "calibration_explanation" | "report_explanation" | "language_accessibility", locale = "en", accessibility_preferences: string[] = []) =>
  request<ExamAssistance>(`/api/v1/examinations/${examId}/assistance`, { method: "POST", body: { task, locale, accessibility_preferences }, headers: examCsrfHeaders() });

export const recordExaminationConsent = (examId: string, accepted: boolean) =>
  request<ExamAction>(`/api/v1/examinations/${examId}/consent`, {
    method: "POST",
    body: { accepted, consent_version: "iris-exam-consent-v1" },
    headers: examCsrfHeaders(),
  });
export const requestExaminationGuidance = (examinationId: string, locale: "en" | "hi" = "en", accessibility_preferences: string[] = []) =>
  request<IntelligenceResponse>("/api/v1/intelligence/examination-guidance", { method: "POST", body: { examination_id: examinationId, locale, accessibility_preferences }, headers: examCsrfHeaders() });
export const requestCalibrationAssistance = (examinationId: string, locale: "en" | "hi" = "en", accessibility_preferences: string[] = []) =>
  request<IntelligenceResponse>("/api/v1/intelligence/calibration-assistance", { method: "POST", body: { examination_id: examinationId, locale, accessibility_preferences }, headers: examCsrfHeaders() });
export const requestEducationalAssistance = (articleSlug: string, task: "simplify" | "language_adaptation" | "myth_clarification" | "recommendations", locale: "en" | "hi" = "en", accessibility_preferences: string[] = []) =>
  request<IntelligenceResponse>("/api/v1/intelligence/educational-assistance", { method: "POST", body: { article_slug: articleSlug, task, locale, accessibility_preferences }, headers: examCsrfHeaders() });

export const calibrateExamination = (examId: string, calibration: ExamCalibration) =>
  request<{
    status: "passed" | "failed" | "unsupported";
    reasons: string[];
    measurement_basis: "user_reported_physical_measurement";
    mm_per_css_px: number | null;
    minimum_renderable_logmar: number | null;
    device_configuration_fingerprint: string | null;
    exam: ExamSession;
  }>(`/api/v1/examinations/${examId}/calibrate`, {
    method: "POST",
    body: calibration,
    headers: examCsrfHeaders(),
  });

export const startExamination = (examId: string, fingerprint: string) =>
  request<ExamAction>(`/api/v1/examinations/${examId}/start`, {
    method: "POST",
    body: { device_configuration_fingerprint: fingerprint },
    headers: examCsrfHeaders(),
  });

export const fetchNextExaminationTrial = (examId: string, fingerprint: string) =>
  request<ExamTrial>(`/api/v1/examinations/${examId}/next-test`, {
    headers: { "X-IRIS-Device-Fingerprint": fingerprint },
  });

export const submitExaminationResponse = (
  examId: string,
  trialId: string,
  selectedDirection: ExamTrial["orientation"],
  fingerprint: string,
) =>
  request<ExamAction>(`/api/v1/examinations/${examId}/responses`, {
    method: "POST",
    body: { trial_id: trialId, selected_direction: selectedDirection, device_configuration_fingerprint: fingerprint },
    headers: examCsrfHeaders(),
  });

export const checkExaminationQuality = (
  examId: string,
  fingerprint: string,
  camera: {
    camera_access_granted: boolean;
    camera_relative_position_stable: boolean;
    camera_face_present_fraction: number;
    camera_exposure_in_band: boolean;
  },
) =>
  request<{
    status: "pass" | "fail" | "warning" | "incomplete";
    checks: Array<Record<string, unknown>>;
    session_status: string;
    clinical_accuracy: "not_validated";
  }>(`/api/v1/examinations/${examId}/quality-check`, {
    method: "POST",
    body: { device_configuration_fingerprint: fingerprint, ...camera },
    headers: examCsrfHeaders(),
  });

export const completeExamination = (examId: string) =>
  request<ExamAction>(`/api/v1/examinations/${examId}/complete`, {
    method: "POST",
    body: {},
    headers: examCsrfHeaders(),
  });

export const fetchExaminationReport = (examId: string) =>
  request<ExamReport>(`/api/v1/examinations/${examId}/report`);
export const fetchReport = (reportId: string, options?: FetchOptions) => request<ReportRecord>(`/api/v1/reports/${reportId}`, options);
export const fetchMonitorHistory = (options?: FetchOptions) => request<MonitorHistory>("/api/v1/monitor/history", options);
export const fetchMonitorTrends = (options?: FetchOptions) => request<MonitorTrends>("/api/v1/monitor/trends", options);
export const fetchMonitorPreferences = (options?: FetchOptions) => request<MonitorPreferences>("/api/v1/monitor/preferences", options);
export const saveMonitorPreferences = (preferences: MonitorPreferences) => request<MonitorPreferences>("/api/v1/monitor/preferences", {
  method: "PUT", body: preferences, headers: { "X-CSRF-Token": readCsrfCookie() },
});
export const requestReportExplanation = (examId: string, questionCode: ReportQuestion) =>
  request<ExamAssistance>(`/api/v1/examinations/${examId}/assistance`, {
    method: "POST", body: { task: "report_explanation", question_code: questionCode, locale: "en", accessibility_preferences: [] }, headers: examCsrfHeaders(),
  });
export const requestReportExplanationById = (reportId: string, questionCode: ReportQuestion, locale: "en" | "hi" = "en", accessibility_preferences: string[] = []) =>
  request<IntelligenceResponse>("/api/v1/intelligence/report-explanation", { method: "POST", body: { report_id: reportId, question_code: questionCode, locale, accessibility_preferences }, headers: examCsrfHeaders() });

export const cancelExamination = (examId: string) =>
  request<ExamAction>(`/api/v1/examinations/${examId}/cancel`, {
    method: "POST",
    body: {},
    headers: examCsrfHeaders(),
  });
