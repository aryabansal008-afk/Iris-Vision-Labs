"use client";

import { useEffect, useState } from "react";

export type AssistantLocale = "en" | "hi";
const STORAGE_KEY = "iris-assistant-locale-v1";

export function useAssistantLocale() {
  const [locale, setLocale] = useState<AssistantLocale>("en");
  useEffect(() => {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (value === "hi" || value === "en") setLocale(value);
  }, []);
  const update = (value: AssistantLocale) => {
    setLocale(value);
    window.localStorage.setItem(STORAGE_KEY, value);
  };
  return [locale, update] as const;
}

export function AssistantLanguageControl({ locale, onChange }: { locale: AssistantLocale; onChange: (value: AssistantLocale) => void }) {
  return <label className="assistant-language-control">Assistant reply language
    <select value={locale} onChange={(event) => onChange(event.target.value as AssistantLocale)} aria-label="Assistant reply language">
      <option value="en">English</option>
      <option value="hi">हिन्दी (AI generated, not clinically reviewed)</option>
    </select>
  </label>;
}
