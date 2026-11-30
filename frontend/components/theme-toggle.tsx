"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { animate, type JSAnimation } from "animejs";
import { Moon, Sun } from "lucide-react";

type InkWash = { x: number; y: number; width: number; height: number; radius: number; color: string };

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [wash, setWash] = useState<InkWash | null>(null);
  const circleRef = useRef<SVGCircleElement>(null);
  const animationRef = useRef<JSAnimation | null>(null);
  const isDark = resolvedTheme === "dark";

  useEffect(() => setMounted(true), []);
  useEffect(() => () => { animationRef.current?.cancel(); }, []);

  const toggleTheme = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (wash) return;
    const next = isDark ? "light" : "dark";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || pathname.startsWith("/scan")) {
      setTheme(next);
      return;
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    const radius = Math.hypot(width, height) + 72;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX || bounds.left + bounds.width / 2;
    const y = event.clientY || bounds.top + bounds.height / 2;
    const color = next === "dark" ? "#212121" : "#F8FAFC";
    animationRef.current?.cancel();
    setWash({ x, y, width, height, radius, color });
    requestAnimationFrame(() => {
      if (!circleRef.current) return;
      animationRef.current = animate(circleRef.current, {
        r: [0, radius],
        duration: 310,
        ease: "out(2.2)",
        onComplete: () => {
          setTheme(next);
          animationRef.current = animate(circleRef.current!, {
            r: [radius, 0],
            duration: 230,
            ease: "in(2.4)",
            onComplete: () => { setWash(null); animationRef.current = null; },
          });
        },
      });
    });
  };

  return <>
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={mounted ? `Switch to ${isDark ? "light" : "dark"} theme` : "Change theme"}
      aria-pressed={mounted ? isDark : undefined}
      className="iris-icon-button theme-toggle"
      data-testid="theme-toggle"
    >
      {!mounted ? <Sun aria-hidden="true" size={18} /> : isDark ? <Sun aria-hidden="true" size={18} /> : <Moon aria-hidden="true" size={18} />}
    </button>
    {wash && <svg
      aria-hidden="true"
      className="liquid-theme-wash"
      viewBox={`0 0 ${wash.width} ${wash.height}`}
      preserveAspectRatio="none"
      data-testid="liquid-theme-wash"
    >
      <defs>
        <filter id="iris-ink-edge" filterUnits="userSpaceOnUse" x={-wash.width} y={-wash.height} width={wash.width * 3} height={wash.height * 3}>
          <feTurbulence type="fractalNoise" baseFrequency="0.009 0.012" numOctaves="2" seed="8" />
          <feDisplacementMap in="SourceGraphic" scale="11" />
        </filter>
        <mask id="iris-ink-mask">
          <rect width={wash.width} height={wash.height} fill="black" />
          <circle ref={circleRef} cx={wash.x} cy={wash.y} r="0" fill="white" filter="url(#iris-ink-edge)" />
        </mask>
      </defs>
      <rect width={wash.width} height={wash.height} fill={wash.color} mask="url(#iris-ink-mask)" />
    </svg>}
  </>;
}
