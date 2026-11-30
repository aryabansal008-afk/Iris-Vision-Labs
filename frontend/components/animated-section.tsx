"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function AnimatedSection({ children, className = "", as = "section", id }: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
  id?: string;
}) {
  const root = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!root.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let context: { revert: () => void } | undefined;
    let cancelled = false;
    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([gsapModule, scrollModule]) => {
      if (cancelled || !root.current) return;
      const gsap = gsapModule.gsap;
      const ScrollTrigger = scrollModule.ScrollTrigger;
      gsap.registerPlugin(ScrollTrigger);
      context = gsap.context(() => {
        gsap.fromTo(root.current, { autoAlpha: 0.72, y: 26 }, {
          autoAlpha: 1,
          y: 0,
          duration: 0.72,
          ease: "power2.out",
          scrollTrigger: { trigger: root.current, start: "top 88%", once: true },
        });
      }, root);
    });
    return () => { cancelled = true; context?.revert(); };
  }, []);

  const Element = as;
  return <Element ref={root as never} id={id} className={`animated-section ${className}`} data-motion-section>{children}</Element>;
}
