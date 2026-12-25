"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { AlertTriangle } from "lucide-react";
import { login } from "@iris/api-client";
import { AuthLayout } from "@/components/app/auth-layout";
import { describeError, ensureGuestSession } from "@/lib/auth";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      await ensureGuestSession();
      const result = await login(String(form.get("username")).trim(), String(form.get("password")));
      router.push(result.principal.is_demo ? "/monitor" : next);
    } catch (e) {
      setError(describeError(e, "Sign-in could not be completed."));
    } finally { setBusy(false); }
  }
  return <form className="form-stack" onSubmit={submit} noValidate>
    <div className="field"><label htmlFor="username">Username</label><input id="username" name="username" autoComplete="username" required autoFocus /></div>
    <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required minLength={8} /></div>
    {error && <div className="alert alert-bad" role="alert"><AlertTriangle size={16} />{error}</div>}
    <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>{busy ? <span className="spinner" /> : "Sign in"}</button>
    <p className="t-small"><Link href="/recover" className="link-arrow" style={{ minHeight: 0 }}>Forgot your password?</Link></p>
    <div className="auth-alt"><p>New here? <Link href="/register">Create an account</Link></p><p style={{ marginTop: 6 }}>No account needed to <Link href="/assess">start a screening as a guest</Link>; sign in afterwards to keep it.</p></div>
  </form>;
}

export default function LoginPage() {
  return <AuthLayout title="Welcome back" lead="Sign in to see your screening history and start a new assessment.">
    <Suspense fallback={<div className="skeleton" style={{ height: 180 }} />}><LoginForm /></Suspense>
  </AuthLayout>;
}
