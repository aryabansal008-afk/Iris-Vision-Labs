"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Eye, Sparkles } from "lucide-react";
import { AccessibleDialog } from "@/components/accessible-dialog";
import { MotionText } from "@/components/motion-text";
import { QualityIndicator, EmptyState, ErrorState, LoadingState } from "@/components/ui-states";
import { ResponsiveChartContainer } from "@/components/responsive-chart-container";
import { SectionHeading } from "@/components/section-heading";
import { SiteNavigation } from "@/components/site-navigation";
import { TiltCard } from "@/components/tilt-card";

const swatches = [
  ["Deep Iris", "#202B46"], ["Iris Cobalt", "#3559C7"], ["Powder Blue", "#8DB9F0"],
  ["Soft Lavender", "#E9E8F8"], ["Pearl White", "#F8FAFC"], ["Sunset Peach", "#F5B69E"],
  ["Clinical Teal", "#087F75"], ["Dark background", "#212121"],
];

export function DesignSystemShowcase() {
  const [dialogOpen, setDialogOpen] = useState(false);
  return <main className="showcase-page"><div className="showcase-shell">
    <SiteNavigation content={{ tagline: "VISION CARE WITHOUT BARRIERS", scan: "Scan", scan_href: "/scan", insights: "Insights", insights_href: "/#insights", science: "Science", science_href: "/#science", login: "Demo login", login_href: "/login", start: "Start a vision check" }}/>
    <section className="showcase-hero"><p className="editorial-label">DEVELOPMENT ONLY · IRIS DESIGN SYSTEM</p><h1><MotionText text="Clinical futurism, in motion."/></h1><p>Design tokens, shared patterns, and accessible movement controls.</p><div className="showcase-actions"><button className="iris-button" onClick={() => setDialogOpen(true)}>Open accessible dialog<Sparkles size={16}/></button><Link className="iris-button iris-button-secondary" href="/">Return to IRIS home<ArrowUpRight size={16}/></Link></div></section>
    <section><SectionHeading eyebrow="01 / Colour" title="A considered clinical palette" description="Token values remain consistent across light and dark surfaces."/><div className="swatch-grid">{swatches.map(([name,color])=><div key={name} className="showcase-swatch" style={{background:color,color:["#202B46","#3559C7","#087F75","#212121"].includes(color)?"#fff":"#202b46"}}><b>{name}</b><code>{color}</code></div>)}</div></section>
    <section><SectionHeading eyebrow="02 / Four-corner interaction" title="Tilt, kept in its lane" description="Move across any corner of a card. Tab focus keeps content steady, touch and reduced-motion modes remain static."/><div className="tilt-showcase-grid">{[["TOP LEFT","NAVIGATION / SCAN"],["TOP RIGHT","EDITORIAL / INSIGHTS"],["BOTTOM LEFT","DECORATIVE / IRIS"],["BOTTOM RIGHT","NAVIGATION / ABOUT"]].map(([corner,label],index)=><TiltCard key={corner} href="#tilt-cards" className="showcase-tilt" label={`${corner} demonstration card`}><div className={`showcase-tilt-content showcase-tilt-${index}`}><span>{label}</span><h3>{corner}</h3><p>Subtle perspective, dynamic glare, smooth return.</p><span className="card-arrow"><ArrowUpRight size={16}/></span></div></TiltCard>)}</div></section>
    <section><SectionHeading eyebrow="03 / Type and actions" title="Editorial hierarchy, clear actions"/><div className="showcase-type"><p className="editorial-label">MANROPE / DISPLAY</p><h2>See with more clarity.</h2><p>Inter / Body · supporting interface and reading text with generous leading.</p><div className="showcase-actions"><button className="iris-button">Primary action<ArrowUpRight size={16}/></button><button className="iris-button iris-button-secondary">Secondary action</button><QualityIndicator status="pass" label="Engineering checks passed"/><QualityIndicator status="warning" label="Clinical accuracy not validated"/></div></div></section>
    <section><SectionHeading eyebrow="04 / Feedback patterns" title="Consistent states"/><div className="state-showcase"><LoadingState label="Loading backend content"/><EmptyState title="No articles available" description="Content will appear here when published."/><ErrorState title="Content unavailable" description="The content service did not respond."/></div></section>
    <section><SectionHeading eyebrow="05 / Responsive chart" title="Scientific data, readable at every width"/><ResponsiveChartContainer label="Example responsive line chart"><svg viewBox="0 0 720 220" role="img" aria-label="Demonstration chart with a gentle line and grid"><path d="M25 30H690M25 80H690M25 130H690M25 180H690" stroke="currentColor" opacity=".1"/><path d="M35 158 C120 148 136 104 220 112 S350 145 422 90 S540 72 680 44" fill="none" stroke="#3559C7" strokeWidth="4"/><circle cx="220" cy="112" r="5" fill="#087F75"/><circle cx="422" cy="90" r="5" fill="#087F75"/></svg></ResponsiveChartContainer></section>
    <section><SectionHeading eyebrow="06 / Measurement boundary" title="The examination surface stays undistorted" description="Tilt, theme washes, parallax and decorative motion are never applied to optical stimuli."/><div className="measurement-preview" data-clinical-measurement="true"><div className="measurement-optotype" aria-label="Illustrative uncalibrated optotype">E</div><p>Illustrative only · stimulus geometry comes from the backend in IRIS Scan.</p></div></section>
    <section className="showcase-tokens"><SectionHeading eyebrow="07 / Theme" title="Try both saved themes" description="Use the navigation theme control. The viewport-wide liquid edge respects reduced-motion settings."/></section>
    <AccessibleDialog open={dialogOpen} onOpenChange={setDialogOpen} title="Accessible dialog" description="Native dialog semantics, focus containment, escape handling and a clear close control."><p>Reusable dialog content slot.</p><button className="iris-button" onClick={()=>setDialogOpen(false)}>Close</button></AccessibleDialog>
  </div></main>;
}
