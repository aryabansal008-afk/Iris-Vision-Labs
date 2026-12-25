"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, Eye, LogOut, Menu, X } from "lucide-react";
import type { LandingContent } from "@iris/api-client";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/lib/auth";

type NavContent = LandingContent["nav"];

/** Used where the page has no backend content (Insights, Monitor, app pages). */
export const DEFAULT_NAV: NavContent = {
  tagline: "Vision care without barriers",
  scan: "Scan", scan_href: "/assess",
  insights: "Insights", insights_href: "/insights",
  science: "Science", science_href: "/#science",
  login: "Sign in", login_href: "/login",
  start: "Start a vision check",
};

const APP_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/history", label: "History" },
  { href: "/insights", label: "Insights" },
  { href: "/settings", label: "Settings" },
];

function isCurrent(pathname: string, href: string) {
  if (href.includes("#")) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The one header for IRIS. `mode="site"` shows the public navigation;
 * `mode="app"` shows the signed-in application navigation. Both share the
 * same brand, spacing, actions and mobile menu.
 */
export function SiteHeader({ content = DEFAULT_NAV, mode = "site" }: { content?: NavContent; mode?: "site" | "app" }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const auth = useAuth();
  // The menu belongs to the page it was opened on, so navigating closes it without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const [scrolled, setScrolled] = useState(false);
  const signedIn = auth.status === "ready" && auth.isUser;
  const name = auth.principal?.username ?? "";

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  const links = mode === "app"
    ? APP_LINKS
    : [
        { href: content.scan_href === "/scan" ? "/assess" : content.scan_href, label: content.scan },
        { href: content.insights_href === "/#insights" ? "/insights" : content.insights_href, label: content.insights },
        { href: content.science_href, label: content.science },
      ];
  const startHref = content.scan_href === "/scan" ? "/assess" : content.scan_href;
  const signOut = () => { void auth.signOut().then(() => router.push("/")); };

  return <header className="site-header" data-scrolled={String(scrolled || open)}>
    <div className="container site-header-inner">
      <Link href="/" className="brand" aria-label="IRIS home">
        <span className="brand-mark"><Eye size={17} aria-hidden="true" /></span>
        <span><span className="brand-word">iris<em>.</em></span>{mode === "site" && <span className="brand-sub">{content.tagline}</span>}</span>
      </Link>
      <nav aria-label={mode === "app" ? "Application" : "Main navigation"} className="site-nav-links">
        {links.map((link) => <Link key={link.href + link.label} href={link.href} aria-current={isCurrent(pathname, link.href) ? "page" : undefined}>{link.label}</Link>)}
      </nav>
      <div className="site-header-actions">
        {mode === "app" && signedIn && <span className="user-chip" title={name}><i>{name.slice(0, 1).toUpperCase()}</i>{name}</span>}
        {mode === "site" && <Link href={signedIn ? "/dashboard" : content.login_href} className="quiet-link">{signedIn ? "Dashboard" : content.login === "Demo login" ? "Sign in" : content.login}</Link>}
        {mode === "app" && auth.status === "ready" && !signedIn && <Link href="/login" className="quiet-link">Sign in</Link>}
        {mode === "site" && <Link href={startHref} className="btn btn-primary btn-sm header-cta">{content.start}<ArrowUpRight size={15} aria-hidden="true" /></Link>}
        {mode === "app" && <Link href="/assess" className="btn btn-secondary btn-sm header-cta">New assessment</Link>}
        <ThemeToggle />
        {mode === "app" && signedIn && <button type="button" className="iris-icon-button header-signout" onClick={signOut} aria-label="Sign out"><LogOut size={16} /></button>}
        <button type="button" className="mobile-menu iris-icon-button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="mobile-navigation" onClick={() => setOpenOn(open ? null : pathname)}>{open ? <X size={18} /> : <Menu size={18} />}</button>
      </div>
    </div>
    <nav id="mobile-navigation" aria-label="Mobile navigation" className="container mobile-nav" hidden={!open}>
      {links.map((link) => <Link key={link.href + link.label} href={link.href} aria-current={isCurrent(pathname, link.href) ? "page" : undefined}>{link.label}<ArrowUpRight size={16} aria-hidden="true" /></Link>)}
      {mode === "site" && <Link href={signedIn ? "/dashboard" : content.login_href}>{signedIn ? "Dashboard" : "Sign in"}<ArrowUpRight size={16} aria-hidden="true" /></Link>}
      {mode === "app" && signedIn && <button type="button" className="mobile-nav-item" onClick={signOut}>Sign out<LogOut size={16} aria-hidden="true" /></button>}
      {mode === "app" && auth.status === "ready" && !signedIn && <Link href="/login">Sign in<ArrowUpRight size={16} aria-hidden="true" /></Link>}
      <Link href={mode === "app" ? "/assess" : startHref} className="btn btn-primary btn-lg">{mode === "app" ? "New assessment" : content.start}</Link>
    </nav>
  </header>;
}
