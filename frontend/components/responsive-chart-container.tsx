import type { ReactNode } from "react";

export function ResponsiveChartContainer({ children, label, className = "" }: {
  children: ReactNode;
  label: string;
  className?: string;
}) {
  return <div className={`responsive-chart ${className}`} role="region" aria-label={label} tabIndex={0}>
    <div className="responsive-chart-inner">{children}</div>
  </div>;
}
