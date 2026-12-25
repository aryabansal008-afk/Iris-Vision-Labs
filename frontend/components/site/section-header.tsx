import type { ReactNode } from "react";

/**
 * Editorial section heading used on every page: an index and label, a display
 * title, and an optional aside aligned to the title's baseline.
 */
export function SectionHeader({ id, index, label, title, aside, reveal = true }: {
  id?: string;
  index?: string;
  label: string;
  title: ReactNode;
  aside?: ReactNode;
  reveal?: boolean;
}) {
  return <header className="section-header" {...(reveal ? { "data-reveal": true } : {})}>
    <div>
      <p className="eyebrow">{index && <><span className="index">{index}</span><span className="rule" aria-hidden="true" /></>}{label}</p>
      <h2 id={id} className="display">{title}</h2>
    </div>
    {aside && <p className="section-header-aside">{aside}</p>}
  </header>;
}
