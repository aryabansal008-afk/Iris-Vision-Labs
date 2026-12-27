"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";

export type AssistantLocale = "en" | "hi";
const STORAGE_KEY = "iris-assistant-locale-v1";

const CHANGE_EVENT = "iris-assistant-locale-change";

// The saved choice lives in localStorage; useSyncExternalStore reads it without a
// set-state-in-effect and keeps every picker on the page (and other tabs) in step.
let memoryLocale: AssistantLocale = "en";   // used when the browser blocks localStorage
function readLocale(): AssistantLocale {
  try { return window.localStorage.getItem(STORAGE_KEY) === "hi" ? "hi" : "en"; } catch { return memoryLocale; }
}
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => { window.removeEventListener("storage", onChange); window.removeEventListener(CHANGE_EVENT, onChange); };
}

export function useAssistantLocale() {
  const locale = useSyncExternalStore(subscribe, readLocale, (): AssistantLocale => "en");
  const update = (value: AssistantLocale) => {
    memoryLocale = value;
    try { window.localStorage.setItem(STORAGE_KEY, value); } catch { /* storage blocked: memoryLocale keeps it until reload */ }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };
  return [locale, update] as const;
}

const OPTIONS: { value: AssistantLocale; label: string; lang: string; note?: string }[] = [
  { value: "en", label: "English", lang: "en" },
  { value: "hi", label: "हिन्दी", lang: "hi", note: "AI generated, not clinically reviewed" },
];

/**
 * Custom select (WAI-ARIA listbox pattern) instead of the browser's native dropdown, so the
 * open list matches the design system. A button shows the current choice; opening it moves
 * focus to the list, where Up/Down, Home/End and Enter/Space choose, and Escape or Tab close.
 * A click outside closes it without changing the choice.
 */
export function AssistantLanguageControl({ locale, onChange }: { locale: AssistantLocale; onChange: (value: AssistantLocale) => void }) {
  const uid = useId();
  const labelId = `${uid}-label`, buttonId = `${uid}-button`, listId = `${uid}-list`;
  const optionId = (i: number) => `${uid}-option-${i}`;
  const selectedIndex = Math.max(0, OPTIONS.findIndex((o) => o.value === locale));
  const selected = OPTIONS[selectedIndex];
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selectedIndex);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const show = (index = selectedIndex) => { setActive(index); setOpen(true); };
  const hide = (refocus: boolean) => { setOpen(false); if (refocus) buttonRef.current?.focus(); };
  const choose = (index: number) => { onChange(OPTIONS[index].value); hide(true); };

  // Focus the list when it opens; close on a pointer press anywhere outside the control.
  useEffect(() => {
    if (!open) return;
    listRef.current?.focus();
    const onPointer = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  const onButtonKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); show(); }
  };
  const onListKey = (event: KeyboardEvent<HTMLUListElement>) => {
    const last = OPTIONS.length - 1;
    const moves: Record<string, () => number> = {
      ArrowDown: () => Math.min(last, active + 1), ArrowUp: () => Math.max(0, active - 1),
      Home: () => 0, End: () => last,
    };
    if (moves[event.key]) { event.preventDefault(); setActive(moves[event.key]()); return; }
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(active); return; }
    if (event.key === "Escape") { event.preventDefault(); hide(true); return; }
    if (event.key === "Tab") { hide(false); }
  };

  return <div className="assistant-language-control" ref={rootRef}>
    <span id={labelId}>Assistant reply language</span>
    <div className="lang-select" data-open={open || undefined}>
      <button
        ref={buttonRef} id={buttonId} type="button" className="lang-select-button"
        aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} aria-labelledby={`${labelId} ${buttonId}`}
        onClick={() => (open ? hide(false) : show())} onKeyDown={onButtonKey}
      >
        <span className="lang-select-value" lang={selected.lang}>{selected.label}{selected.note && <span className="lang-select-note"> · {selected.note}</span>}</span>
        <ChevronDown className="lang-select-chevron" size={18} aria-hidden="true" />
      </button>
      {open && <ul
        ref={listRef} id={listId} role="listbox" tabIndex={-1} className="lang-select-list"
        aria-labelledby={labelId} aria-activedescendant={optionId(active)} onKeyDown={onListKey}
      >
        {OPTIONS.map((option, i) => <li
          key={option.value} id={optionId(i)} role="option" aria-selected={i === selectedIndex}
          data-active={i === active || undefined} lang={option.lang}
          onPointerMove={() => setActive(i)} onClick={() => choose(i)}
        >
          <span className="lang-select-option-text"><span>{option.label}</span>{option.note && <span className="lang-select-note">{option.note}</span>}</span>
          {i === selectedIndex && <Check size={16} aria-hidden="true" />}
        </li>)}
      </ul>}
    </div>
  </div>;
}
