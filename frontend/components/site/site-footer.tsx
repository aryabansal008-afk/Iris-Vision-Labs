import Link from "next/link";
import { Eye } from "lucide-react";
import type { HomeContent } from "@iris/api-client";

const DEFAULT_LINKS = [
  { href: "/assess", label: "Scan" },
  { href: "/insights", label: "Insights" },
  { href: "/#references", label: "Scientific sources" },
  { href: "/#trust", label: "Privacy" },
  { href: "/#accessibility", label: "Accessibility" },
];
const DEFAULT_LIMIT = "IRIS provides preliminary screening only. It is not a diagnosis, prescription or substitute for professional eye care.";

function normalise(href: string) {
  if (href === "/scan") return "/assess";
  if (href.startsWith("#")) return `/${href}`;
  return href;
}

/** The one footer for every public page. Content comes from the backend when the page has it. */
export function SiteFooter({ content = null }: { content?: HomeContent | null }) {
  const footer = content?.landing.footer;
  const links = (footer?.links ?? DEFAULT_LINKS).map((link) => ({ ...link, href: normalise(link.href) }));
  return <footer className="site-footer">
    <div className="container">
      <div className="site-footer-grid">
        <div className="site-footer-brand">
          <Link href="/" className="brand" aria-label="IRIS home"><span className="brand-mark"><Eye size={17} aria-hidden="true" /></span><span className="brand-word">iris<em>.</em></span></Link>
          <p>{footer?.brand ?? content?.footer_brand ?? "Vision care without barriers."}</p>
        </div>
        <p className="site-footer-limit">{footer?.limitation ?? content?.footer_limit ?? DEFAULT_LIMIT}</p>
        <nav aria-label="Footer navigation">{links.map((link) => <Link key={link.label} href={link.href}>{link.label}</Link>)}</nav>
      </div>
      <div className="site-footer-base"><span id="references">{footer?.credit ?? "© IRIS · Vision Care Without Barriers"}</span><span>Preliminary screening · Clinical validation not established</span></div>
    </div>
  </footer>;
}
