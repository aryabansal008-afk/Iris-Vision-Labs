"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { animate } from "animejs";
import type { LandingContent } from "@iris/api-client";

export function StorySteps({ steps }: { steps: LandingContent["walkthrough"]["steps"] }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let context: { revert: () => void } | undefined;
    let cancelled = false;
    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([g, s]) => {
      if (cancelled || !root.current) return;
      g.gsap.registerPlugin(s.ScrollTrigger);
      context = g.gsap.context(() => {
        const cards = g.gsap.utils.toArray<HTMLElement>("[data-story-step]", root.current);
        cards.forEach((card) => {
          g.gsap.fromTo(card, { autoAlpha: 0.55, y: 28 }, {
            autoAlpha: 1,
            y: 0,
            ease: "none",
            scrollTrigger: { trigger: card, start: "top 82%", end: "top 48%", scrub: 0.6 },
          });
        });
      }, element);
    });
    return () => { cancelled = true; context?.revert(); };
  }, []);
  return <div ref={root} className="walkthrough-track">{steps.map((step, i) => <article data-story-step className="walkthrough-step" key={step.number}><div className="walkthrough-marker"><span>{step.number}</span><i /></div><div className="walkthrough-step-copy"><h3>{step.title}</h3><p>{step.body}</p></div><div className={`walkthrough-illustration illustration-${i + 1}`} aria-hidden="true"><svg className="illus-waves" viewBox="0 0 160 160" fill="none"><circle className="wave wave-a" cx="80" cy="80" r="55"/><ellipse className="wave wave-b" cx="80" cy="80" rx="55" ry="34"/><ellipse className="wave wave-c" cx="80" cy="80" rx="34" ry="55"/><path className="wave wave-d" d="M25 80c14-24 26-24 40 0s26 24 40 0 26-24 30-18"/></svg><div className="illus-core"><span>{String(i + 1).padStart(2, "0")}</span></div></div></article>)}</div>;
}

export function AdaptiveIntelligenceVisual() {
  const root = useRef<HTMLDivElement>(null);
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    event.currentTarget.style.setProperty("--orb-rotate-x", `${-y * 20}deg`);
    event.currentTarget.style.setProperty("--orb-rotate-y", `${x * 24}deg`);
    event.currentTarget.style.setProperty("--orb-shift-x", `${x * 12}px`);
    event.currentTarget.style.setProperty("--orb-shift-y", `${y * 12}px`);
  };
  const reset = () => {
    root.current?.style.setProperty("--orb-rotate-x", "0deg");
    root.current?.style.setProperty("--orb-rotate-y", "0deg");
    root.current?.style.setProperty("--orb-shift-x", "0px");
    root.current?.style.setProperty("--orb-shift-y", "0px");
  };
  return <div ref={root} onPointerMove={move} onPointerLeave={reset} className="intelligence-orb" aria-hidden="true"><div/><div/><div/></div>;
}

export function AnimatedCounter({ value, label }: { value: string; label: string }) {
  const ref = useRef<HTMLElement>(null);
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const match = value.match(/^([^\d]*)([\d,.]+)(.*)$/);
    if (!match) return;
    const prefix = match[1] ?? "";
    const numeric = Number((match[2] ?? "").replaceAll(",", ""));
    const suffix = match[3] ?? "";
    if (!Number.isFinite(numeric)) return;
    let animation: { cancel: () => void } | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting || animation) return;
      const counter = { value: 0 };
      animation = animate(counter, {
        value: numeric,
        duration: 1450,
        ease: "out(3)",
        onUpdate: () => setDisplay(`${prefix}${counter.value.toFixed((match[2]?.split(".")[1] ?? "").length)}${suffix}`),
        onComplete: () => setDisplay(value),
      });
    }, { threshold: 0.5 });
    observer.observe(element);
    return () => { observer.disconnect(); animation?.cancel(); };
  }, [value]);
  return <strong ref={ref as never} aria-label={`${value} ${label}`}>{display}</strong>;
}
