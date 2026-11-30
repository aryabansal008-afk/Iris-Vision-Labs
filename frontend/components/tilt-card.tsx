"use client";

import Link from "next/link";
import { useRef, type PointerEvent, type ReactNode } from "react";

export function TiltCard({ children, className = "", href, label }: {
  children: ReactNode;
  className?: string;
  href?: string;
  label?: string;
}) {
  const face = useRef<HTMLDivElement>(null);
  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const target = face.current;
    if (!target || event.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    const rotateX = (0.5 - y) * 16;
    const rotateY = (x - 0.5) * 16;
    target.style.setProperty("--tilt-x", `${rotateX.toFixed(2)}deg`);
    target.style.setProperty("--tilt-y", `${rotateY.toFixed(2)}deg`);
    target.style.setProperty("--glare-x", `${(x * 100).toFixed(1)}%`);
    target.style.setProperty("--glare-y", `${(y * 100).toFixed(1)}%`);
    target.dataset.tiltX = rotateX.toFixed(2);
    target.dataset.tiltY = rotateY.toFixed(2);
  };
  const reset = () => {
    if (!face.current) return;
    face.current.style.setProperty("--tilt-x", "0deg");
    face.current.style.setProperty("--tilt-y", "0deg");
    face.current.dataset.tiltX = "0";
    face.current.dataset.tiltY = "0";
  };

  const content = <div className={`tilt-card ${className}`} onPointerMove={pointerMove} onPointerLeave={reset}>
    <div ref={face} className="tilt-card-face" data-tilt-face data-tilt-x="0" data-tilt-y="0">
      <div className="tilt-card-glare" aria-hidden="true" />
      <div className="tilt-card-content">{children}</div>
    </div>
  </div>;

  if (!href) return <div role="group" aria-label={label} className="tilt-card-wrap">{content}</div>;
  return <Link href={href} aria-label={label} className="tilt-card-link">{content}</Link>;
}
