"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, createGuestSession, fetchAuthMe, logout, type AuthPrincipal } from "@iris/api-client";

export type AuthState =
  | { status: "loading"; principal: null }
  | { status: "ready"; principal: AuthPrincipal }
  | { status: "offline"; principal: null };

/** Reads the current principal once and exposes refresh / sign-out. */
export function useAuth() {
  const [state, setState] = useState<AuthState>({ status: "loading", principal: null });
  const refresh = useCallback(async () => {
    try {
      const principal = await fetchAuthMe();
      setState({ status: "ready", principal });
      return principal;
    } catch {
      setState({ status: "offline", principal: null });
      return null;
    }
  }, []);
  useEffect(() => { let active = true; void Promise.resolve().then(() => { if (active) void refresh(); }); return () => { active = false; }; }, [refresh]);
  const signOut = useCallback(async () => {
    try { await logout(); } catch { /* an expired session is already signed out */ }
    await refresh();
  }, [refresh]);
  return { ...state, refresh, signOut, isUser: state.status === "ready" && state.principal.principal_type === "user" };
}

/** A guest session is needed before login, registration or any assessment. */
export async function ensureGuestSession(): Promise<void> {
  try {
    await createGuestSession();
  } catch (error) {
    if (!(error instanceof ApiError) || ![409, 422].includes(error.status)) throw error;
  }
}

export function describeError(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (error instanceof ApiError && error.code === "CSRF_ORIGIN_REJECTED") {
    // The API only accepts requests from the web addresses in its API_CORS_ORIGINS setting.
    return "The IRIS server is not accepting requests from this web address yet. Please try again later. (Site owner: add this address to the API's API_CORS_ORIGINS setting.)";
  }
  if (error instanceof ApiError) return error.message || fallback;
  if (error instanceof TypeError) return "The IRIS service could not be reached. Check your connection and try again.";
  return error instanceof Error && error.message ? error.message : fallback;
}
