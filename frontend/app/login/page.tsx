"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, ArrowLeft } from "lucide-react";
import { createGuestSession, login, type LandingContent } from "@iris/api-client";
import { ThemeToggle } from "@/components/theme-toggle";
import { fetchHomeContent } from "@iris/api-client";

export default function LoginPage() {
  const router = useRouter();
  const [labels, setLabels] = useState<LandingContent["nav"] | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { const controller = new AbortController(); fetchHomeContent({ signal: controller.signal }).then((data) => setLabels(data.landing.nav)).catch(() => undefined); return () => controller.abort(); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setStatus("");
    const form = new FormData(event.currentTarget);
    try {
      await createGuestSession();
      const result = await login(String(form.get("username")), String(form.get("passcode")));
      setStatus(`Signed in as ${result.principal.username}. Opening your synthetic Monitor dashboard…`);
      router.push("/monitor");
    } catch { setStatus("Sign-in could not be completed. Check the details and try again."); }
    finally { setBusy(false); }
  }
  return <main className="login-page"><header><Link href="/" className="brand-lockup"><span className="brand-mark"><Eye size={20}/></span><span className="brand-word">iris<span>.</span></span></Link><ThemeToggle/></header><section className="login-panel"><Link href="/" className="login-back"><ArrowLeft size={15}/>{labels?.science ?? "IRIS"}</Link><p className="eyebrow">IRIS / DEMO ACCESS</p><h1>{labels?.login ?? "Demo login"}</h1><p>Sign in to the demonstration account to explore synthetic monitoring features.</p><form onSubmit={submit}><div className="login-field-heading"><label htmlFor="username">Username</label><span>Demo: user1</span></div><input id="username" name="username" autoComplete="username" required/><div className="login-field-heading"><label htmlFor="passcode">Passcode</label><span>Demo: 12345678abc</span></div><input id="passcode" name="passcode" type="password" autoComplete="current-password" required/><button className="iris-button" type="submit" disabled={busy}>{busy ? "Signing in…" : labels?.login ?? "Sign in"}</button></form><p aria-live="polite" className="login-status">{status}</p><small>Guest access remains available for IRIS Scan and educational source previews.</small><Link href="/scan" className="login-guest">Continue as guest <ArrowLeft size={14}/></Link></section></main>;
}
