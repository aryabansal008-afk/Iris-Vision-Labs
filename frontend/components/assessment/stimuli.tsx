import type { AssessmentStimulus } from "@iris/api-client";

// The path below draws an E whose spine is on the left, i.e. its open side
// points RIGHT at 0 degrees. SVG rotation is clockwise.
const ROTATION = { right: 0, down: 90, left: 180, up: 270 } as const;

export function TumblingE({ orientation, heightPx, strokePx, color = "#101626" }: { orientation: keyof typeof ROTATION; heightPx: number; strokePx: number; color?: string }) {
  const size = Math.max(10, Math.round(heightPx * 100) / 100);
  return <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Tumbling E" aria-hidden="true" data-orientation={orientation}>
    <g transform={`rotate(${ROTATION[orientation]} 50 50)`} fill="none" stroke={color} strokeWidth={(strokePx * 100) / size} strokeLinecap="square">
      <path d="M10 10 H90 M10 10 V90 M10 50 H90 M10 90 H90" />
    </g>
  </svg>;
}

export function ClockDial({ spokes, diameterPx, color = "#141828" }: { spokes: number; diameterPx: number; color?: string }) {
  const r = 100;
  const lines: string[] = [];
  for (let i = 0; i < spokes; i++) {
    const angle = (Math.PI * 2 * i) / spokes;
    for (const offset of [-5, 0, 5]) {
      const ox = Math.cos(angle + Math.PI / 2) * offset;
      const oy = Math.sin(angle + Math.PI / 2) * offset;
      lines.push(`M${(ox + Math.cos(angle) * 22).toFixed(2)} ${(oy + Math.sin(angle) * 22).toFixed(2)} L${(ox + Math.cos(angle) * r).toFixed(2)} ${(oy + Math.sin(angle) * r).toFixed(2)}`);
    }
  }
  return <svg width={diameterPx} height={diameterPx} viewBox="-115 -115 230 230" role="img" aria-label="Clock dial of radial lines" aria-hidden="true">
    <path d={lines.join(" ")} stroke={color} strokeWidth={2.2} strokeLinecap="round" fill="none" />
    {Array.from({ length: 12 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 12 - Math.PI / 2;
      return <text key={i} x={Math.cos(angle) * 109} y={Math.sin(angle) * 109 + 4} textAnchor="middle" fontSize="9" fontFamily="Inter, Arial, sans-serif" fill="#6b7390">{i === 0 ? 12 : i}</text>;
    })}
  </svg>;
}

export function SvgPlate({ markup, sizePx }: { markup: string; sizePx: number }) {
  // The markup is produced by the IRIS backend from numeric parameters only.
  return <div style={{ width: sizePx, height: sizePx }} dangerouslySetInnerHTML={{ __html: markup }} />;
}

export function Stimulus({ stimulus }: { stimulus: AssessmentStimulus }) {
  if (stimulus.type === "tumbling_e") {
    const [r, g, b] = stimulus.letter_rgb;
    return <TumblingE orientation={stimulus.orientation} heightPx={stimulus.css_height_px} strokePx={stimulus.stroke_width_css_px} color={`rgb(${r} ${g} ${b})`} />;
  }
  if (stimulus.type === "clock_dial") {
    const [r, g, b] = stimulus.line_rgb;
    return <ClockDial spokes={stimulus.spokes} diameterPx={Math.min(stimulus.css_diameter_px, typeof window === "undefined" ? 420 : Math.min(window.innerWidth - 80, 460))} color={`rgb(${r} ${g} ${b})`} />;
  }
  if (stimulus.type === "svg") {
    return <SvgPlate markup={stimulus.markup} sizePx={typeof window === "undefined" ? 360 : Math.min(400, window.innerWidth - 80)} />;
  }
  // amsler_grid and camera_capture are interactive and rendered by their own steps.
  return null;
}
