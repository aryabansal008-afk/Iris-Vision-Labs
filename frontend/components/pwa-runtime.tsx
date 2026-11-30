"use client";

import { useEffect, useState } from "react";

export function PwaRuntime() {
  const [online, setOnline] = useState(true);
  const [publicSnapshotInUse, setPublicSnapshotInUse] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  useEffect(() => {
    setOnline(navigator.onLine);
    const stored = window.localStorage.getItem("iris-accessibility-v1");
    let preferences: { largeText?: boolean; highContrast?: boolean } = {};
    try { preferences = stored ? JSON.parse(stored) as typeof preferences : {}; } catch { window.localStorage.removeItem("iris-accessibility-v1"); }
    setLargeText(!!preferences.largeText);
    setHighContrast(!!preferences.highContrast);
    const onlineHandler = () => { setOnline(true); setPublicSnapshotInUse(false); };
    const offlineHandler = () => setOnline(false);
    const workerMessage = (event: MessageEvent) => {
      if (event.data?.type === "IRIS_OFFLINE_PUBLIC_COPY") setPublicSnapshotInUse(true);
    };
    const localSnapshot = () => setPublicSnapshotInUse(true);
    window.addEventListener("online", onlineHandler);
    window.addEventListener("offline", offlineHandler);
    window.addEventListener("iris-public-snapshot", localSnapshot);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", workerMessage);
      void navigator.serviceWorker.register("/service-worker.js").catch(() => undefined);
    }
    return () => {
      window.removeEventListener("online", onlineHandler);
      window.removeEventListener("offline", offlineHandler);
      window.removeEventListener("iris-public-snapshot", localSnapshot);
      if ("serviceWorker" in navigator) navigator.serviceWorker.removeEventListener("message", workerMessage);
    };
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("iris-text-large", largeText);
    document.documentElement.classList.toggle("iris-high-contrast", highContrast);
    window.localStorage.setItem("iris-accessibility-v1", JSON.stringify({ largeText, highContrast }));
  }, [largeText, highContrast]);
  return <>
    <details className="accessibility-toolbar">
      <summary aria-label="Open accessibility options">Access</summary>
      <div role="group" aria-label="Accessibility preferences">
        <button type="button" aria-pressed={largeText} onClick={() => setLargeText((value) => !value)}>Larger text</button>
        <button type="button" aria-pressed={highContrast} onClick={() => setHighContrast((value) => !value)}>High contrast</button>
      </div>
    </details>
    {!online && <div className="offline-notice" role="status" aria-live="polite">Offline mode · Saved public reading may be available. Screening, saved reports and Adaption assistance need a connection.</div>}
    {online && publicSnapshotInUse && <div className="offline-notice" role="status" aria-live="polite">Saved public content is in use · reconnect for the latest sources and article updates. Screening, reports and Adaption assistance need a live service.</div>}
  </>;
}
