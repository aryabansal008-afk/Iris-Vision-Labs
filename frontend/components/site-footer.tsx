import Link from "next/link";
import type { HomeContent } from "@iris/api-client";

export function SiteFooter({ content }: { content: HomeContent | null }) {
  const footer = content?.landing.footer;
  return <footer className="site-footer">
    <div className="footer-brand"><Link href="/" aria-label="IRIS home">iris<span>.</span></Link><p>{footer?.brand ?? content?.footer_brand ?? ""}</p></div>
    <p>{footer?.limitation ?? content?.footer_limit ?? ""}</p>
    <nav aria-label="Footer navigation">{footer?.links.map((link) => <Link key={link.label} href={link.href}>{link.label}</Link>)}</nav>
    <span id="references">{footer?.credit ?? ""}</span>
  </footer>;
}
