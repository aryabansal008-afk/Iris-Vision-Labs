"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function AccessibleDialog({ open, onOpenChange, title, description, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open]);
  return <dialog ref={dialog} className="iris-dialog" aria-labelledby="iris-dialog-title" aria-describedby={description ? "iris-dialog-description" : undefined}
    onClose={() => onOpenChange(false)} onCancel={() => onOpenChange(false)}>
    <div className="iris-dialog-head"><div><h2 id="iris-dialog-title">{title}</h2>{description && <p id="iris-dialog-description">{description}</p>}</div>
      <button type="button" className="iris-icon-button" aria-label="Close dialog" onClick={() => dialog.current?.close()}><X size={18}/></button></div>
    <div className="iris-dialog-content">{children}</div>
  </dialog>;
}
