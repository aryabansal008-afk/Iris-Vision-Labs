"use client";

import { useState } from "react";
import { AlertTriangle, ArrowUpRight, Check, Info } from "lucide-react";
import { AccessibleDialog } from "@/components/accessible-dialog";
import { EmptyState, ErrorState, LoadingState, QualityIndicator } from "@/components/ui-states";
import { SectionHeader } from "@/components/site/section-header";
import { SiteHeader } from "@/components/site/site-header";

const TOKENS: Array<[string, string, string]> = [
  ["Midnight navy", "--navy", "Brand, primary actions, headings"],
  ["Background", "--background", "Page canvas"],
  ["Ice", "--ice", "Secondary sections, muted surfaces"],
  ["Surface", "--surface", "Cards, inputs"],
  ["Border", "--border", "Hairlines and card edges"],
  ["Slate", "--muted-foreground", "Secondary text"],
  ["Teal", "--teal", "Medical indicators and markers only"],
];

/** Development-only reference of the IRIS design system (route: /dev/design-system). */
export function DesignSystemShowcase() {
  const [dialogOpen, setDialogOpen] = useState(false);
  return <>
    <SiteHeader />
    <main className="container" style={{ paddingBottom: 120 }}>
      <section className="page-masthead">
        <p className="eyebrow">Development only · IRIS design system</p>
        <h1 className="display-xl page-title">One system, every page.</h1>
        <div className="page-masthead-foot"><p className="lead">Tokens, type, components and states shared by the public site, the app and the assessment.</p><button type="button" className="btn btn-primary" onClick={() => setDialogOpen(true)}>Open dialog<ArrowUpRight size={16} /></button></div>
      </section>

      <section className="section"><SectionHeader index="01" label="Colour" title="A controlled palette" reveal={false} />
        <div className="grid grid-4">{TOKENS.map(([name, token, use]) => <div key={token} className="card"><div style={{ height: 72, borderRadius: 10, border: "1px solid var(--border)", background: `var(${token})` }} /><p className="t-subtitle" style={{ marginTop: 14 }}>{name}</p><p className="t-meta"><code>{token}</code> · {use}</p></div>)}</div>
        <div className="badge-row" style={{ marginTop: 20 }}><span className="badge badge-ok">ok</span><span className="badge badge-warn">warn</span><span className="badge badge-bad">bad</span><span className="badge badge-accent badge-dot">accent</span><span className="badge badge-info">info</span><span className="badge">neutral</span></div>
      </section>

      <section className="section"><SectionHeader index="02" label="Typography" title="Editorial hierarchy" reveal={false} />
        <div className="stack" style={{ gap: 18 }}><p className="display-xl">Display XL · hero</p><p className="display">Display · section titles</p><p className="t-display">Page title · app</p><p className="t-title">Title · cards</p><p className="lead">Lead · introductions at a comfortable measure.</p><p className="t-body">Body · supporting copy with generous leading.</p><p className="eyebrow"><span className="index">01</span><span className="rule" />Label</p></div>
      </section>

      <section className="section"><SectionHeader index="03" label="Actions" title="Buttons and links" reveal={false} />
        <div className="btn-row"><button type="button" className="btn btn-primary">Primary<ArrowUpRight size={16} /></button><button type="button" className="btn btn-secondary">Secondary</button><button type="button" className="btn btn-ghost">Ghost</button><button type="button" className="btn btn-danger">Danger</button><a className="link-arrow" href="#top">Text link<ArrowUpRight size={15} /></a><button type="button" className="chip selected">Chip selected</button><button type="button" className="chip">Chip</button></div>
      </section>

      <section className="section"><SectionHeader index="04" label="Forms and feedback" title="Consistent states" reveal={false} />
        <div className="grid grid-2">
          <div className="form-stack card"><div className="field"><label htmlFor="ds-input">Input</label><input id="ds-input" placeholder="Placeholder" /></div><label className="check"><input type="checkbox" defaultChecked />Checkbox row</label><QualityIndicator status="pass" label="Engineering checks passed" /><QualityIndicator status="warning" label="Clinical accuracy not validated" /></div>
          <div className="stack"><div className="alert"><Info size={16} />Neutral information.</div><div className="alert alert-ok"><Check size={16} />Positive confirmation.</div><div className="alert alert-warn"><AlertTriangle size={16} />Something needs attention.</div><div className="alert alert-bad"><AlertTriangle size={16} />Something went wrong.</div></div>
        </div>
        <div className="grid grid-3" style={{ marginTop: 16 }}><LoadingState label="Loading backend content" /><EmptyState title="No articles available" description="Content will appear here when published." /><ErrorState title="Content unavailable" description="The content service did not respond." /></div>
      </section>

      <section className="section"><SectionHeader index="05" label="Measurement boundary" title="The stimulus surface is never themed" reveal={false} />
        <div className="stimulus" data-clinical-measurement="true"><svg width="120" height="120" viewBox="0 0 100 100" aria-label="Illustrative uncalibrated optotype" role="img"><path d="M0 0H100V20H20V40H100V60H20V80H100V100H0Z" fill="#101626" /></svg></div>
        <p className="t-small" style={{ marginTop: 12 }}>Illustrative only · stimulus geometry comes from the backend during an assessment.</p>
      </section>

      <AccessibleDialog open={dialogOpen} onOpenChange={setDialogOpen} title="Accessible dialog" description="Native dialog semantics, focus containment, escape handling and a clear close control."><div className="btn-row" style={{ justifyContent: "flex-end" }}><button type="button" className="btn btn-primary" onClick={() => setDialogOpen(false)}>Close</button></div></AccessibleDialog>
    </main>
  </>;
}
