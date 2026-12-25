"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Eraser } from "lucide-react";

type Props = {
  cells: number;
  cssSizePx: number;
  lineRgb: [number, number, number];
  busy: boolean;
  onSubmit: (answer: { marked: number[]; central_dot_visible: boolean }) => void;
};

/**
 * Amsler grid at physical size. Keyboard: arrows move the highlight, Space or Enter
 * toggles a mark, Escape clears the highlight. Mouse/touch: click a square.
 * Nothing is scored here; the marked squares and the dot answer go to the backend.
 */
export function AmslerGridStep({ cells, cssSizePx, lineRgb, busy, onSubmit }: Props) {
  const total = cells * cells;
  const centre = Math.floor(cells / 2) * cells + Math.floor(cells / 2);
  const [marked, setMarked] = useState<Set<number>>(() => new Set());
  const [cursor, setCursor] = useState<number | null>(null);
  const [dotVisible, setDotVisible] = useState<boolean | null>(null);
  const [announce, setAnnounce] = useState("");
  const gridRef = useRef<HTMLDivElement>(null);
  const size = Math.min(cssSizePx, typeof window === "undefined" ? cssSizePx : Math.min(window.innerWidth - 64, window.innerHeight - 320));
  const cell = size / cells;
  const colour = `rgb(${lineRgb[0]} ${lineRgb[1]} ${lineRgb[2]})`;

  const toggle = useCallback((index: number) => {
    setMarked((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index); else next.add(index);
      const row = Math.floor(index / cells) + 1;
      const col = (index % cells) + 1;
      setAnnounce(`Square row ${row}, column ${col} ${next.has(index) ? "marked" : "unmarked"}. ${next.size} marked.`);
      return next;
    });
  }, [cells]);

  const onKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const from = cursor ?? centre;
    let next = from;
    if (event.key === "ArrowUp") next = from - cells >= 0 ? from - cells : from;
    else if (event.key === "ArrowDown") next = from + cells < total ? from + cells : from;
    else if (event.key === "ArrowLeft") next = from % cells > 0 ? from - 1 : from;
    else if (event.key === "ArrowRight") next = from % cells < cells - 1 ? from + 1 : from;
    else if (event.key === " " || event.key === "Enter") { event.preventDefault(); toggle(from); setCursor(from); return; }
    else if (event.key === "Escape") { setCursor(null); return; }
    else return;
    event.preventDefault();
    setCursor(next);
    const row = Math.floor(next / cells) + 1;
    const col = (next % cells) + 1;
    setAnnounce(`Row ${row}, column ${col}${marked.has(next) ? ", marked" : ""}.`);
  };

  useEffect(() => { gridRef.current?.focus({ preventScroll: true }); }, []);

  const lines = useMemo(() => {
    const path: string[] = [];
    for (let i = 0; i <= cells; i++) {
      const p = +(i * cell).toFixed(2);
      path.push(`M0 ${p} H${size}`, `M${p} 0 V${size}`);
    }
    return path.join(" ");
  }, [cells, cell, size]);

  const canSubmit = dotVisible !== null && !busy;
  return <div className="amsler">
    <div className="stimulus" data-testid="stimulus" style={{ padding: 24 }}>
      <div
        ref={gridRef}
        className="amsler-grid"
        role="application"
        aria-label={`Amsler grid, ${cells} by ${cells} squares. Arrow keys move, Space marks a square.`}
        tabIndex={0}
        onKeyDown={onKey}
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" style={{ display: "block" }}>
          <rect width={size} height={size} fill="#fff" />
          <path d={lines} stroke={colour} strokeWidth={1.1} fill="none" shapeRendering="crispEdges" />
          {[...marked].map((index) => <rect key={index} x={(index % cells) * cell} y={Math.floor(index / cells) * cell} width={cell} height={cell} fill="rgba(163, 61, 49, .35)" />)}
          {cursor !== null && <rect x={(cursor % cells) * cell + 1} y={Math.floor(cursor / cells) * cell + 1} width={cell - 2} height={cell - 2} fill="none" stroke="#2f4fd9" strokeWidth={2} />}
          <circle cx={size / 2} cy={size / 2} r={Math.max(3, cell * 0.28)} fill={colour} />
        </svg>
        <div className="amsler-hit" onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const col = Math.min(cells - 1, Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * cells)));
          const row = Math.min(cells - 1, Math.max(0, Math.floor(((event.clientY - rect.top) / rect.height) * cells)));
          toggle(row * cells + col);
          setCursor(row * cells + col);
          gridRef.current?.focus({ preventScroll: true });
        }} />
      </div>
    </div>
    <p className="sr-only" aria-live="polite">{announce}</p>
    <div className="grid grid-2" style={{ alignItems: "start" }}>
      <section className="card form-stack">
        <h2 className="t-subtitle">Marked squares: {marked.size}</h2>
        <p className="t-small">Keep looking at the centre dot while you judge the lines. Mark squares where lines look wavy, bent, blurred or missing. Leave the grid unmarked if everything looks straight.</p>
        <button className="btn btn-ghost btn-sm" type="button" disabled={marked.size === 0 || busy} onClick={() => { setMarked(new Set()); setAnnounce("All marks cleared."); }}><Eraser size={15} />Clear marks</button>
      </section>
      <section className="card form-stack">
        <h2 className="t-subtitle">Did the centre dot stay visible the whole time?</h2>
        <div className="btn-row" role="radiogroup" aria-label="Centre dot visible">
          <button type="button" role="radio" aria-checked={dotVisible === true} className={`btn ${dotVisible === true ? "btn-primary" : "btn-secondary"}`} onClick={() => setDotVisible(true)}>Yes, always</button>
          <button type="button" role="radio" aria-checked={dotVisible === false} className={`btn ${dotVisible === false ? "btn-primary" : "btn-secondary"}`} onClick={() => setDotVisible(false)}>No, it disappeared or faded</button>
        </div>
      </section>
    </div>
    <div className="assess-actions">
      <span className="t-small">{marked.size === 0 ? "No squares marked." : `${marked.size} square${marked.size === 1 ? "" : "s"} marked.`}</span>
      <button className="btn btn-primary btn-lg" disabled={!canSubmit} onClick={() => onSubmit({ marked: [...marked].sort((a, b) => a - b), central_dot_visible: dotVisible === true })}>{busy ? <span className="spinner" /> : <><Check size={16} />{marked.size === 0 ? "Nothing looks distorted" : "Done marking"}</>}</button>
    </div>
  </div>;
}
