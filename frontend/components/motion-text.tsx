"use client";

import { useEffect, useRef } from "react";
import { animate, stagger } from "animejs";

export function MotionText({ text, className = "" }: { text: string; className?: string }) {
  const root = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = root.current;
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const glyphs = node.querySelectorAll<HTMLElement>("[data-motion-glyph]");
    const animation = animate(glyphs, {
      opacity: [0.25, 1],
      translateY: ["0.18em", "0em"],
      delay: stagger(18),
      duration: 560,
      ease: "out(3)",
    });
    return () => { animation.cancel(); };
  }, [text]);

  const segments = text.split(/(\s+)/);

  return <span className={className}>
    <span className="sr-only">{text}</span>
    <span ref={root} className="motion-text-visual" aria-hidden="true">
      {segments.map((segment, index) => /^\s+$/.test(segment)
        ? segment
        : <span className="motion-text-word" key={`${segment}-${index}`}>
            {Array.from(segment).map((glyph, glyphIndex) => <span key={`${glyph}-${glyphIndex}`} className="motion-text-glyph" data-motion-glyph>{glyph}</span>)}
          </span>)}
    </span>
  </span>;
}
