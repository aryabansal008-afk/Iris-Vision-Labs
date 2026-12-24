"use client";

import { useEffect, useRef } from "react";

/**
 * Procedural close-up eye for the landing hero.
 * Canvas 2D only: skin, sclera and iris are rendered once into offscreen layers,
 * then composed each frame with gaze, pupil breathing, catch-light and a natural blink.
 * Pauses offscreen and in hidden tabs; draws a single open frame for reduced motion.
 */

type Layers = { skin: HTMLCanvasElement; iris: HTMLCanvasElement; scale: number };
type Pt = [number, number];

const OPEN = { up: [[-0.44, -0.66], [0.44, -0.72]] as Pt[], lo: [[-0.42, 0.38], [0.44, 0.35]] as Pt[] };
const SHUT = { up: [[-0.42, 0.24], [0.46, 0.2]] as Pt[], lo: [[-0.4, 0.3], [0.44, 0.27]] as Pt[] };
const L: Pt = [-1, 0.03];
const R: Pt = [1, -0.05];
const IRIS_R = 0.43;

function mulberry(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPt = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
function bez(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  return [
    u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
    u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
  ];
}

function lids(open: number) {
  const up: [Pt, Pt] = [lerpPt(SHUT.up[0]!, OPEN.up[0]!, open), lerpPt(SHUT.up[1]!, OPEN.up[1]!, open)];
  const lo: [Pt, Pt] = [lerpPt(SHUT.lo[0]!, OPEN.lo[0]!, open), lerpPt(SHUT.lo[1]!, OPEN.lo[1]!, open)];
  return { up, lo };
}

function buildSkin(size: number, rand: () => number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const s = size / 2;
  g.translate(s, s);
  g.scale(s / 1.9, s / 1.9);
  // base warm skin with directional light from the upper left
  const base = g.createRadialGradient(-0.6, -1.1, 0.1, 0, 0, 2.6);
  base.addColorStop(0, "#d6a273");
  base.addColorStop(0.35, "#a8714a");
  base.addColorStop(0.7, "#6f4429");
  base.addColorStop(1, "#2c1a10");
  g.fillStyle = base;
  g.fillRect(-2, -2, 4, 4);
  // brow bone highlight
  const brow = g.createRadialGradient(-0.1, -1.25, 0.05, -0.1, -1.25, 1.2);
  brow.addColorStop(0, "rgba(255,214,170,0.55)");
  brow.addColorStop(1, "rgba(255,214,170,0)");
  g.fillStyle = brow;
  g.fillRect(-2, -2, 4, 4);
  // eye socket shadow
  const socket = g.createRadialGradient(0, -0.05, 0.4, 0, -0.05, 1.45);
  socket.addColorStop(0, "rgba(40,20,10,0.55)");
  socket.addColorStop(0.6, "rgba(40,20,10,0.18)");
  socket.addColorStop(1, "rgba(40,20,10,0)");
  g.fillStyle = socket;
  g.fillRect(-2, -2, 4, 4);
  // upper lid surface, slightly lighter and smooth, so a closed eye reads as a lid
  g.beginPath();
  g.moveTo(L[0] - 0.08, L[1]);
  g.bezierCurveTo(-0.5, -1.02, 0.5, -1.08, R[0] + 0.1, R[1]);
  g.bezierCurveTo(0.5, 0.48, -0.5, 0.5, L[0] - 0.08, L[1]);
  const lid = g.createLinearGradient(0, -1, 0, 0.4);
  lid.addColorStop(0, "rgba(196,140,98,0.0)");
  lid.addColorStop(0.35, "rgba(186,128,88,0.55)");
  lid.addColorStop(1, "rgba(120,72,44,0.5)");
  g.fillStyle = lid;
  g.fill();
  // lid crease
  g.beginPath();
  g.moveTo(-1.02, -0.12);
  g.bezierCurveTo(-0.55, -1.0, 0.55, -1.06, 1.06, -0.2);
  for (const [w, a] of [[0.12, 0.08], [0.07, 0.14], [0.035, 0.22]] as const) {
    g.strokeStyle = `rgba(48,24,12,${a})`;
    g.lineWidth = w;
    g.stroke();
  }
  // brow hairs, soft and out of focus
  g.save();
  for (let i = 0; i < 260; i++) {
    const t = rand();
    const x = lerp(-1.5, 1.4, t);
    const y = -1.55 + Math.pow(Math.abs(t - 0.45) * 1.6, 2) * 0.5 + rand() * 0.1;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 0.08, y - 0.04, x + 0.18 + rand() * 0.06, y - 0.02 + rand() * 0.03);
    g.strokeStyle = `rgba(${30 + rand() * 20},${16 + rand() * 10},8,${0.25 + rand() * 0.35})`;
    g.lineWidth = 0.008 + rand() * 0.006;
    g.stroke();
  }
  g.restore();
  // skin grain
  const img = g.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 6;
    d[i] = d[i]! + n; d[i + 1] = d[i + 1]! + n; d[i + 2] = d[i + 2]! + n;
  }
  g.putImageData(img, 0, 0);
  return c;
}

function buildIris(px: number, rand: () => number) {
  const c = document.createElement("canvas");
  c.width = c.height = px;
  const g = c.getContext("2d")!;
  const r = px / 2;
  g.translate(r, r);
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.clip();
  const base = g.createRadialGradient(0, 0, 0, 0, 0, r);
  base.addColorStop(0, "#1c0e06");
  base.addColorStop(0.24, "#4e2a10");
  base.addColorStop(0.42, "#8a4f1d");
  base.addColorStop(0.62, "#653d17");
  base.addColorStop(0.82, "#36220f");
  base.addColorStop(1, "#140d07");
  g.fillStyle = base;
  g.fillRect(-r, -r, px, px);
  const lightFibres = ["#d99c4c", "#b97832", "#eab86c", "#c98a3e", "#8c7a3a"];
  const darkFibres = ["#2a1608", "#3b2010", "#1a0e06"];
  g.lineCap = "round";
  for (let i = 0; i < 3400; i++) {
    const a = rand() * Math.PI * 2;
    const r0 = r * (0.2 + rand() * 0.35);
    const r1 = Math.min(r * 0.96, r0 + r * (0.12 + rand() * 0.5));
    const bend = (rand() - 0.5) * 0.12;
    const dark = rand() < 0.38;
    g.strokeStyle = dark ? darkFibres[(rand() * darkFibres.length) | 0]! : lightFibres[(rand() * lightFibres.length) | 0]!;
    g.globalAlpha = dark ? 0.18 + rand() * 0.25 : 0.06 + rand() * 0.22;
    g.lineWidth = r * (0.004 + rand() * 0.01);
    g.beginPath();
    g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    const am = a + bend;
    const rm = (r0 + r1) / 2;
    g.quadraticCurveTo(Math.cos(am) * rm, Math.sin(am) * rm, Math.cos(a + bend * 0.4) * r1, Math.sin(a + bend * 0.4) * r1);
    g.stroke();
  }
  // crypts
  g.globalAlpha = 1;
  for (let i = 0; i < 46; i++) {
    const a = rand() * Math.PI * 2;
    const rr = r * (0.46 + rand() * 0.36);
    g.save();
    g.translate(Math.cos(a) * rr, Math.sin(a) * rr);
    g.rotate(a);
    g.beginPath();
    g.ellipse(0, 0, r * (0.03 + rand() * 0.05), r * (0.012 + rand() * 0.02), 0, 0, Math.PI * 2);
    g.fillStyle = `rgba(20,10,4,${0.35 + rand() * 0.3})`;
    g.fill();
    g.restore();
  }
  // collarette, a jagged golden ring
  g.beginPath();
  for (let i = 0; i <= 220; i++) {
    const a = (i / 220) * Math.PI * 2;
    const rr = r * (0.37 + Math.sin(a * 13) * 0.02 + Math.sin(a * 29 + 1) * 0.012 + (rand() - 0.5) * 0.015);
    if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.strokeStyle = "rgba(240,190,110,0.16)";
  g.lineWidth = r * 0.06;
  g.stroke();
  g.strokeStyle = "rgba(240,190,110,0.28)";
  g.lineWidth = r * 0.022;
  g.stroke();
  // limbal ring
  const limb = g.createRadialGradient(0, 0, r * 0.78, 0, 0, r);
  limb.addColorStop(0, "rgba(10,6,3,0)");
  limb.addColorStop(0.7, "rgba(10,6,3,0.55)");
  limb.addColorStop(1, "rgba(6,3,1,0.95)");
  g.fillStyle = limb;
  g.fillRect(-r, -r, px, px);
  return c;
}

export function HeroEye({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rand = mulberry(20261224);
    let layers: Layers | null = null;
    let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, unit = 0;

    let lastBox = "";
    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const key = `${Math.round(box.width)}x${Math.round(box.height)}`;
      if (key === lastBox && layers) return;
      lastBox = key;
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      W = Math.max(2, Math.round(box.width * dpr));
      H = Math.max(2, Math.round(box.height * dpr));
      canvas.width = W; canvas.height = H;
      const portrait = H > W * 1.1;
      unit = portrait ? W * 0.62 : Math.max(W * 0.36, H * 0.58);
      cx = portrait ? W * 0.52 : W * 0.56;
      cy = portrait ? H * 0.5 : H * 0.42;
      const skinSize = Math.min(560, Math.max(320, Math.round(unit * 0.9)));
      const irisPx = Math.min(900, Math.round(unit * IRIS_R * 2));
      if (!layers || Math.abs(layers.scale - unit) > 24) {
        layers = { skin: buildSkin(skinSize, mulberry(7)), iris: buildIris(irisPx, mulberry(11)), scale: unit };
      } else layers.scale = unit;
    };

    // state
    let open = 1;
    let blinkAt = performance.now() + 1600;
    let blinkStart = -1;
    let doubleBlink = false;
    const gaze = { x: 0, y: 0, tx: 0, ty: 0 };
    let nextSaccade = performance.now() + 2000;
    let pointerActive = 0;
    let visible = true;
    let raf = 0;
    let scroll = 0;
    let frozen = false;

    const onPointer = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect();
      const nx = ((e.clientX - b.left) * dpr - cx) / (unit * 2.2);
      const ny = ((e.clientY - b.top) * dpr - cy) / (unit * 2.2);
      gaze.tx = Math.max(-1, Math.min(1, nx)) * 0.2;
      gaze.ty = Math.max(-1, Math.min(1, ny)) * 0.1;
      pointerActive = performance.now();
    };
    const onScroll = () => { scroll = Math.min(1, window.scrollY / Math.max(1, window.innerHeight)); };

    function blinkOpenness(now: number) {
      if (blinkStart < 0) {
        if (now >= blinkAt) { blinkStart = now; }
        else return 1;
      }
      const t = now - blinkStart;
      const CLOSE = 95, HOLD = 45, OPEN_MS = 210;
      if (t < CLOSE) { const k = t / CLOSE; return 1 - k * k; }
      if (t < CLOSE + HOLD) return 0;
      if (t < CLOSE + HOLD + OPEN_MS) { const k = (t - CLOSE - HOLD) / OPEN_MS; return 1 - Math.pow(1 - k, 3); }
      blinkStart = -1;
      if (!doubleBlink && Math.random() < 0.18) { doubleBlink = true; blinkAt = now + 140; }
      else { doubleBlink = false; blinkAt = now + 3200 + Math.random() * 3800; }
      return 1;
    }

    function draw(now: number) {
      if (!layers) return;
      const g = ctx!;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, W, H);
      const u = layers.scale;
      const zoom = 1 + scroll * 0.08;
      g.translate(cx, cy - scroll * H * 0.05);
      g.scale(u * zoom, u * zoom);

      // skin
      const sk = layers.skin;
      const skUnits = 3.8;
      g.imageSmoothingQuality = "high";
      g.drawImage(sk, -skUnits / 2, -skUnits / 2, skUnits, skUnits);

      const { up, lo } = lids(open);
      const opening = () => {
        g.beginPath();
        g.moveTo(L[0], L[1]);
        g.bezierCurveTo(up[0][0], up[0][1], up[1][0], up[1][1], R[0], R[1]);
        g.bezierCurveTo(lo[1][0], lo[1][1], lo[0][0], lo[0][1], L[0], L[1]);
        g.closePath();
      };

      if (open > 0.02) {
        g.save();
        opening();
        g.clip();
        // sclera
        const scl = g.createRadialGradient(0.05, 0, 0.1, 0, 0, 1.05);
        scl.addColorStop(0, "#e6d8ca");
        scl.addColorStop(0.5, "#c3a995");
        scl.addColorStop(0.85, "#7a5643");
        scl.addColorStop(1, "#3e2619");
        g.fillStyle = scl;
        g.fillRect(-1.1, -1, 2.2, 2);
        // iris
        const ix = gaze.x, iy = -0.01 + gaze.y;
        g.save();
        g.translate(ix, iy);
        g.scale(1 - Math.abs(gaze.x) * 0.25, 1);
        const halo = g.createRadialGradient(0, 0, IRIS_R * 0.92, 0, 0, IRIS_R * 1.12);
        halo.addColorStop(0, "rgba(30,16,8,0.5)");
        halo.addColorStop(1, "rgba(30,16,8,0)");
        g.fillStyle = halo;
        g.beginPath(); g.arc(0, 0, IRIS_R * 1.12, 0, Math.PI * 2); g.fill();
        g.drawImage(layers.iris, -IRIS_R, -IRIS_R, IRIS_R * 2, IRIS_R * 2);
        // pupil
        const pr = IRIS_R * (0.36 + Math.sin(now / 1900) * 0.02 + (1 - open) * 0.03);
        const pg = g.createRadialGradient(0, 0, pr * 0.6, 0, 0, pr * 1.1);
        pg.addColorStop(0, "#030201");
        pg.addColorStop(0.82, "#070402");
        pg.addColorStop(1, "rgba(20,10,4,0)");
        g.fillStyle = pg;
        g.beginPath(); g.arc(0, 0, pr * 1.1, 0, Math.PI * 2); g.fill();
        // cornea gloss and window reflection
        const gloss = g.createRadialGradient(-0.1, -0.16, 0, 0, 0, IRIS_R * 1.1);
        gloss.addColorStop(0, "rgba(255,240,220,0.18)");
        gloss.addColorStop(1, "rgba(255,240,220,0)");
        g.fillStyle = gloss;
        g.beginPath(); g.arc(0, 0, IRIS_R, 0, Math.PI * 2); g.fill();
        g.restore();
        // catch-light stays fixed to the light source, not to the iris
        g.save();
        g.translate(0.13, -0.17);
        g.rotate(-0.22);
        const win = g.createLinearGradient(0, -0.13, 0.02, 0.16);
        win.addColorStop(0, "rgba(255,250,240,0.62)");
        win.addColorStop(0.55, "rgba(255,240,220,0.22)");
        win.addColorStop(1, "rgba(255,240,220,0)");
        g.fillStyle = win;
        g.beginPath();
        g.moveTo(-0.03, -0.125);
        g.bezierCurveTo(0.03, -0.14, 0.08, -0.115, 0.095, -0.07);
        g.bezierCurveTo(0.1, 0.0, 0.085, 0.09, 0.06, 0.15);
        g.bezierCurveTo(0.03, 0.16, 0.0, 0.15, -0.02, 0.13);
        g.bezierCurveTo(-0.01, 0.05, -0.02, -0.04, -0.03, -0.125);
        g.closePath();
        g.fill();
        g.restore();
        g.beginPath();
        g.arc(-0.13, 0.05, 0.016, 0, Math.PI * 2);
        g.fillStyle = "rgba(255,248,236,0.9)";
        g.fill();
        // lid shadow over the eyeball
        const shade = g.createLinearGradient(0, up[0][1] * 0.75, 0, 0.1);
        shade.addColorStop(0, "rgba(28,14,6,0.7)");
        shade.addColorStop(1, "rgba(28,14,6,0)");
        g.fillStyle = shade;
        g.fillRect(-1.1, -1, 2.2, 1.2);
        const corner = g.createRadialGradient(-1, 0.03, 0, -1, 0.03, 0.35);
        corner.addColorStop(0, "rgba(150,70,60,0.55)");
        corner.addColorStop(1, "rgba(150,70,60,0)");
        g.fillStyle = corner;
        g.fillRect(-1.1, -0.4, 0.6, 0.8);
        g.restore();
      }

      // lash line and lower lid margin
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(L[0], L[1]);
      g.bezierCurveTo(up[0][0], up[0][1], up[1][0], up[1][1], R[0], R[1]);
      g.strokeStyle = "rgba(18,9,4,0.92)";
      g.lineWidth = 0.035;
      g.stroke();
      g.beginPath();
      g.moveTo(L[0], L[1]);
      g.bezierCurveTo(lo[0][0], lo[0][1], lo[1][0], lo[1][1], R[0], R[1]);
      g.strokeStyle = "rgba(120,60,44,0.55)";
      g.lineWidth = 0.022;
      g.stroke();

      // upper lashes: sweep up and out when open, fold down as the lid closes
      const lr = mulberry(99);
      const p0: Pt = L, p3: Pt = R;
      for (let i = 0; i < 120; i++) {
        const t = 0.07 + (i / 120) * 0.92;
        const [x, y] = bez(p0, up[0], up[1], p3, t);
        const clump = Math.sin(i * 0.9) * 0.08;
        const len = (0.08 + Math.pow(t, 1.5) * 0.2) * (0.7 + lr() * 0.55);
        const outward = (t - 0.35) * 1.3;
        const ang = lerp(Math.PI * 0.5 + 0.2, -Math.PI * 0.45, open) + outward * 0.55 * open + clump + (lr() - 0.5) * 0.12;
        const ex = x + Math.cos(ang) * len * 0.35 + outward * len * 0.6;
        const ey = y + Math.sin(ang) * len;
        const mx = x + (ex - x) * 0.25, my = y + (ey - y) * 0.95;
        const a = 0.5 + lr() * 0.4;
        const w = 0.007 + lr() * 0.005;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, x + (ex - x) * 0.55, y + (ey - y) * 0.72);
        g.strokeStyle = `rgba(14,7,3,${a})`; g.lineWidth = w; g.stroke();
        g.beginPath(); g.moveTo(x + (ex - x) * 0.5, y + (ey - y) * 0.68); g.quadraticCurveTo(x + (ex - x) * 0.8, y + (ey - y) * 0.95, ex, ey);
        g.strokeStyle = `rgba(14,7,3,${a * 0.55})`; g.lineWidth = w * 0.45; g.stroke();
      }
      // lower lashes
      for (let i = 0; i < 50; i++) {
        const t = 0.25 + (i / 50) * 0.7;
        const [x, y] = bez(L, lo[0], lo[1], R, t);
        const len = 0.04 + lr() * 0.05;
        g.beginPath();
        g.moveTo(x, y + 0.01);
        g.lineTo(x + (t - 0.4) * len, y + len);
        g.strokeStyle = `rgba(30,15,8,${0.3 + lr() * 0.3})`;
        g.lineWidth = 0.004;
        g.stroke();
      }
    }

    function frame(now: number) {
      if (!visible) { raf = 0; return; }
      open = blinkOpenness(now);
      if (now - pointerActive > 2600 && now > nextSaccade) {
        gaze.tx = (rand() - 0.5) * 0.18;
        gaze.ty = (rand() - 0.5) * 0.07;
        nextSaccade = now + 1400 + rand() * 2600;
      }
      const k = now - pointerActive < 2600 ? 0.09 : 0.18;
      gaze.x += (gaze.tx - gaze.x) * k;
      gaze.y += (gaze.ty - gaze.y) * k;
      draw(now);
      raf = requestAnimationFrame(frame);
    }

    resize();
    canvas.dataset.ready = "true";
    if (reduce) {
      draw(performance.now());
    } else {
      raf = requestAnimationFrame(frame);
      window.addEventListener("pointermove", onPointer, { passive: true });
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    const ro = new ResizeObserver(() => { resize(); if (reduce || frozen || !raf) draw(performance.now()); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting && document.visibilityState === "visible";
      if (visible && !reduce && !raf && !frozen) raf = requestAnimationFrame(frame);
    });
    io.observe(canvas);
    const onVis = () => {
      visible = document.visibilityState === "visible";
      if (visible && !reduce && !raf && !frozen) raf = requestAnimationFrame(frame);
    };
    document.addEventListener("visibilitychange", onVis);

    // test and demo hook: ?eye=closed or ?eye=open freezes a frame
    const freeze = new URLSearchParams(window.location.search).get("eye");
    if (freeze) {
      cancelAnimationFrame(raf); raf = 0; visible = false; frozen = true;
      open = freeze === "closed" ? 0 : freeze === "half" ? 0.45 : 1;
      draw(performance.now());
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
