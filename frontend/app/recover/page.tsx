"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { recoverPassword, type RecoverResult } from "@iris/api-client";
import { AuthLayout } from "@/components/app/auth-layout";
import { describeError } from "@/lib/auth";

export default function RecoverPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<RecoverResult | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("new_password"));
    if (password.length < 10) { setError("Use at least 10 characters for the new password."); return; }
    if (password !== String(form.get("confirm"))) { setError("Passwords do not match."); return; }
    setBusy(true); setError("");
    try {
      setDone(await recoverPassword({ username: String(form.get("username")).trim(), recovery_code: String(form.get("recovery_code")).trim(), new_password: password }));
    } catch (e) { setError(describeError(e, "The password could not be reset.")); }
    finally { setBusy(false); }
  }
  if (done) {
    return <AuthLayout title="Password reset" lead={done.message}>
      <div className="card" style={{ display: "grid", gap: 12 }}>
        <p className="t-label">Your new recovery code</p>
        <div className="recovery-code">{done.recovery_code}</div>
        <p className="t-small">{done.recovery_note}</p>
      </div>
      <Link className="btn btn-primary btn-lg btn-block" href="/login">Sign in</Link>
    </AuthLayout>;
  }
  return <AuthLayout title="Reset your password" lead="Enter the recovery code you saved when you created the account. IRIS cannot e-mail a reset link.">
    <form className="form-stack" onSubmit={submit} noValidate>
      <div className="field"><label htmlFor="username">Username</label><input id="username" name="username" autoComplete="username" required /></div>
      <div className="field"><label htmlFor="recovery_code">Recovery code</label><input id="recovery_code" name="recovery_code" autoComplete="one-time-code" placeholder="XXXX-XXXX-XXXX-XXXX" required /></div>
      <div className="field"><label htmlFor="new_password">New password</label><input id="new_password" name="new_password" type="password" autoComplete="new-password" required minLength={10} /></div>
      <div className="field"><label htmlFor="confirm">Confirm new password</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" required /></div>
      {error && <div className="alert alert-bad" role="alert"><AlertTriangle size={16} />{error}</div>}
      <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>{busy ? <span className="spinner" /> : <><Check size={16} />Reset password</>}</button>
      <p className="auth-alt">Lost the code too? The account cannot be recovered; create a new one and keep the next code safe.</p>
    </form>
  </AuthLayout>;
}
