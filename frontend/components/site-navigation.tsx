"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Menu } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import type { LandingContent } from "@iris/api-client";

export function SiteNavigation({ content, variant = "default" }: { content: LandingContent["nav"]; variant?: "default" | "overlay" }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (variant !== "overlay") return;
    const update = () => setScrolled(window.scrollY > window.innerHeight * 0.82);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [variant]);
  return <header className={variant === "overlay" ? "site-nav site-nav-overlay" : "site-nav"} data-scrolled={variant === "overlay" ? String(scrolled || menuOpen) : undefined}>
    <Link href="/" className="brand-lockup" aria-label="IRIS home">
      <span className="brand-mark"><Eye size={20} aria-hidden="true" /></span>
      <span className="brand-word">iris<span>.</span><small>{content.tagline}</small></span>
    </Link>
    <nav aria-label="Main navigation" className="desktop-nav">
      <Link href={content.scan_href}>{content.scan}</Link>
      <Link href={content.insights_href}>{content.insights}</Link>
      <Link href={content.science_href}>{content.science}</Link>
    </nav>
    <div className="nav-actions">
      <Link href={content.login_href} className="nav-login-link">{content.login}</Link>
      <Link href={content.scan_href} className="nav-scan-link">{content.start} <span aria-hidden="true">↗</span></Link>
      <ThemeToggle />
      <button type="button" className="mobile-menu iris-icon-button" aria-label="Navigation links" aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen((open) => !open)}><Menu size={19}/></button>
    </div>
    <nav id="mobile-navigation" aria-label="Mobile navigation" className="mobile-nav" hidden={!menuOpen} onClick={(event) => { if ((event.target as HTMLElement).closest("a")) setMenuOpen(false); }}>
      <Link href={content.scan_href}>{content.scan}</Link><Link href={content.insights_href}>{content.insights}</Link><Link href={content.science_href}>{content.science}</Link><Link href={content.login_href}>{content.login}</Link><Link href={content.scan_href} className="iris-button">{content.start}</Link>
    </nav>
  </header>;
}
