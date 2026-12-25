"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/** Splits "2.2B+" into prefix "", number 2.2 (1 decimal) and suffix "B+". Returns null if there is no number. */
function parse(value: string) {
  const m = value.match(/^(\D*?)(\d+(?:[.,]\d+)?)(.*)$/);
  if (!m) return null;
  const digits = m[2].replace(",", ".");
  return { prefix: m[1], target: Number(digits), decimals: digits.split(".")[1]?.length ?? 0, suffix: m[3] };
}

/**
 * Counts a statistic up from zero the first time it scrolls into view (GSAP + ScrollTrigger).
 * The server renders the final value, so it reads correctly without JavaScript, to screen
 * readers (a visually hidden copy of the final value), and under reduced motion, where no animation runs.
 */
export function CountUp({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const parts = parse(value);
    if (!el || !parts || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const counter = { n: 0 };
    const render = () => { el.textContent = `${parts.prefix}${counter.n.toFixed(parts.decimals)}${parts.suffix}`; };
    const ctx = gsap.context(() => {
      render();
      gsap.to(counter, {
        n: parts.target,
        duration: 2.2,
        ease: "power3.out",
        onUpdate: render,
        onComplete: () => { el.textContent = value; },
        scrollTrigger: { trigger: el, start: "top 85%", once: true },
      });
    });
    return () => { ctx.revert(); el.textContent = value; };
  }, [value]);

  return <strong className={className}>
    <span className="sr-only">{value}</span>
    <span ref={ref} aria-hidden="true">{value}</span>
  </strong>;
}
