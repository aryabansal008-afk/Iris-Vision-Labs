"use client";

import { useEffect, useRef } from "react";

const BRUSH = 0.14;    // brush radius as a share of the image's shorter side
const HEAL = 0.012;    // how fast erased areas fill back in, per frame (≈ 2 s to fully heal)

/**
 * Brush-erase overlay for the hero photograph. A muted navy-grey copy of the same photo
 * covers the colour original; moving a fine pointer across it wipes the cover away with a
 * soft brush, and the wiped areas slowly heal. Purely decorative: the real <img> below is
 * what assistive tech and no-JS visitors get. Off for touch and reduced-motion users.
 */
export function EraseReveal({ src }: { src: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = canvas.getContext("2d");
    const mask = document.createElement("canvas");
    const mctx = mask.getContext("2d");
    const cover = document.createElement("canvas");
    const cctx = cover.getContext("2d", { willReadFrequently: true });
    if (!ctx || !mctx || !cctx) return;

    const img = new window.Image();
    img.decoding = "async";
    img.src = src;

    let w = 0, h = 0, dpr = 1, raf = 0, ready = false, active = false;
    let last: { x: number; y: number } | null = null;

    /** Draw the photo the way CSS object-fit: cover + object-position does, then tone it. */
    const buildCover = () => {
      const pos = getComputedStyle(host.querySelector("img") ?? host).objectPosition.split(" ").map((v) => parseFloat(v) / 100);
      const [px = 0.5, py = 0.5] = pos;
      const scale = Math.max(cover.width / img.naturalWidth, cover.height / img.naturalHeight);
      const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
      cctx.drawImage(img, (cover.width - dw) * px, (cover.height - dh) * py, dw, dh);
      const data = cctx.getImageData(0, 0, cover.width, cover.height);
      const d = data.data;
      for (let i = 0; i < d.length; i += 4) {
        // contrast-stretched luminance, then a duotone from midnight navy (#18223B) to ice (#D3DCEA)
        const raw = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        const l = Math.min(1, Math.max(0, (raw - 0.35) / 0.6)) ** 1.25;
        d[i] = 24 + (211 - 24) * l;
        d[i + 1] = 34 + (220 - 34) * l;
        d[i + 2] = 59 + (234 - 59) * l;
      }
      cctx.putImageData(data, 0, 0);
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.round(rect.width * dpr); h = Math.round(rect.height * dpr);
      if (!w || !h) return;
      for (const c of [canvas, mask, cover]) { c.width = w; c.height = h; }
      if (ready) { buildCover(); compose(); }
    };

    const compose = () => {
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(cover, 0, 0);
      ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(mask, 0, 0);
    };

    const dab = (x: number, y: number) => {
      const r = Math.min(w, h) * BRUSH;
      const g = mctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(0,0,0,0.9)");
      g.addColorStop(0.55, "rgba(0,0,0,0.55)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      mctx.fillStyle = g;
      mctx.beginPath(); mctx.arc(x, y, r, 0, Math.PI * 2); mctx.fill();
    };

    /** Heal the mask a little each frame; stop the loop once nothing is erased. */
    const tick = () => {
      mctx.globalCompositeOperation = "destination-out";
      mctx.fillStyle = `rgba(0,0,0,${HEAL})`;
      mctx.fillRect(0, 0, w, h);
      mctx.globalCompositeOperation = "source-over";
      compose();
      // sample a coarse grid to see whether anything is still erased
      const probe = mctx.getImageData(0, 0, w, h).data;
      let left = false;
      for (let i = 3; i < probe.length; i += 4 * 97) if (probe[i] > 6) { left = true; break; }
      if (left || active) raf = requestAnimationFrame(tick);
      else { mctx.clearRect(0, 0, w, h); compose(); raf = 0; }
    };
    const run = () => { if (!raf) raf = requestAnimationFrame(tick); };

    const onMove = (e: PointerEvent) => {
      if (!ready || e.pointerType !== "mouse") return;
      const rect = host.getBoundingClientRect();
      const p = { x: (e.clientX - rect.left) * dpr, y: (e.clientY - rect.top) * dpr };
      const step = Math.min(w, h) * BRUSH * 0.35;
      if (last) {
        const dist = Math.hypot(p.x - last.x, p.y - last.y);
        for (let t = step; t < dist; t += step) dab(last.x + ((p.x - last.x) * t) / dist, last.y + ((p.y - last.y) * t) / dist);
      }
      dab(p.x, p.y);
      last = p;
      active = true;
      run();
    };
    const onLeave = () => { last = null; active = false; };

    img.onload = () => {
      ready = true;
      resize();
      canvas.dataset.ready = "true";
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    return () => {
      ro.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, [src]);

  return <canvas ref={canvasRef} className="erase-reveal" aria-hidden="true" />;
}
