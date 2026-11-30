"use client";

import { useEffect, useState } from "react";
import { fetchLiveHealth, type LiveHealth } from "@iris/api-client";

type State = { kind: "loading" } | { kind: "connected"; data: LiveHealth } | { kind: "unavailable" };

export function BackendStatus() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    fetchLiveHealth({ signal: controller.signal })
      .then((data) => setState({ kind: "connected", data }))
      .catch(() => setState({ kind: "unavailable" }));
    return () => controller.abort();
  }, []);

  const label = state.kind === "connected" ? "API connected" : state.kind === "loading" ? "Connecting to API…" : "API unavailable";
  const isConnected = state.kind === "connected";
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-foreground/10 bg-background/60 px-3 py-1.5 text-xs" aria-live="polite">
      <span className={`size-2 rounded-full ${isConnected ? "bg-iris-teal" : "bg-iris-peach"}`} aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
