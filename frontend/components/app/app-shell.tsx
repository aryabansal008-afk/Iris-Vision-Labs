"use client";

import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site/site-header";

/** Signed-in and guest application pages: the shared header in app mode, one content column. */
export function AppShell({ children }: { children: ReactNode }) {
  return <div className="app-shell">
    <a href="#main" className="skip-link">Skip to content</a>
    <SiteHeader mode="app" />
    <main id="main" className="app-main">{children}</main>
  </div>;
}
