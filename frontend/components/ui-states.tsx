import { AlertCircle, CheckCircle2, LoaderCircle, PackageOpen } from "lucide-react";
import type { ReactNode } from "react";

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return <div className="iris-state" role="status"><LoaderCircle className="state-spin" size={20} aria-hidden="true"/><span>{label}</span></div>;
}
export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="iris-state iris-empty"><PackageOpen size={24} aria-hidden="true"/><h3>{title}</h3>{description && <p>{description}</p>}{action}</div>;
}
export function ErrorState({ title = "Something went wrong", description, action }: { title?: string; description: string; action?: ReactNode }) {
  return <div className="iris-state iris-error" role="alert"><AlertCircle size={22} aria-hidden="true"/><h3>{title}</h3><p>{description}</p>{action}</div>;
}
export function QualityIndicator({ status, label }: { status: "pass" | "warning" | "fail" | "not-assessed"; label: string }) {
  const Icon = status === "pass" ? CheckCircle2 : AlertCircle;
  return <span className={`quality-indicator quality-${status}`}><Icon size={15} aria-hidden="true"/><span>{label}</span></span>;
}
