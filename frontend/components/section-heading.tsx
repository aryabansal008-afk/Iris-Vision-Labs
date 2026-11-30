import type { ReactNode } from "react";

export function SectionHeading({ eyebrow, title, description, align = "left" }: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
}) {
  return <div className={`section-heading section-heading-${align}`}>
    {eyebrow && <p className="section-eyebrow">{eyebrow}</p>}
    <h2>{title}</h2>
    {description && <p className="section-description">{description}</p>}
  </div>;
}
