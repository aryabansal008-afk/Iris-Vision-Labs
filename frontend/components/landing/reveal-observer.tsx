"use client";

import { useEffect } from "react";

/**
 * One IntersectionObserver for every [data-reveal] element on the page.
 * Content is fully visible in server HTML; only elements below the fold are
 * hidden after hydration and revealed as they scroll in. Reduced motion skips it.
 */
export function RevealObserver() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const fold = window.innerHeight * 0.92;
    nodes.forEach((node) => { if (node.getBoundingClientRect().top < fold) node.classList.add("is-visible"); });
    document.documentElement.classList.add("js-reveal");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    nodes.forEach((node) => { if (!node.classList.contains("is-visible")) observer.observe(node); });
    return () => { observer.disconnect(); document.documentElement.classList.remove("js-reveal"); };
  }, []);
  return null;
}
