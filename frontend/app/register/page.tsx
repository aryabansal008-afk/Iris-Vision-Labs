"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Copy } from "lucide-react";
import { register, type RegisterResult } from "@iris/api-client";
import { AuthLayout } from "@/components/app/auth-layout";
import { describeError, ensureGuestSession } from "@/lib/auth";

const USERNAME = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,63}$/;

export default function RegisterPage() {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<RegisterResult | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const username = String(form.get("username")).trim();
    const password = String(form.get("password"));
    const confirm = String(form.get("confirm"));
    const email = String(form.get("email") || "").trim();
    const next: Record<string, string> = {};
    if (!USERNAME.test(username)) next.username = "3 to 64 characters: letters, digits, dot, dash or underscore.";
    if (password.length < 10) next.password = "Use at least 10 characters.";
    if (password !== confirm) next.confirm = "Passwords do not match.";
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) next.email = "Enter a valid e-mail address, or leave it empty.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await ensureGuestSession();
      const result = await register({ username, password, display_name: String(form.get("display_name") || "").trim() || undefined, email: email || undefined });
      setDone(result);
    } catch (e) {
      setErrors({ form: describeError(e, "The account could not be created.") });
    } finally { setBusy(false); }
  }

  if (done) {
    return <AuthLayout title="Save your recovery code" lead="IRIS does not send e-mail, so this code is the only way to reset a forgotten password. It is shown once.">
      <div className="card" style={{ display: "grid", gap: 14 }}>
        <div className="recovery-code" data-testid="recovery-code">{done.recovery_code}</div>
        <button type="button" className="btn btn-secondary" onClick={() => { void navigator.clipboard?.writeText(done.recovery_code).then(() => setCopied(true)); }}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "Copied" : "Copy code"}</button>
        <p className="t-small">{done.recovery_note}</p>
        {done.claimed_assessments > 0 && <div className="alert alert-ok"><Check size={16} />{done.claimed_assessments} screening{done.claimed_assessments === 1 ? "" : "s"} from your guest session {done.claimed_assessments === 1 ? "was" : "were"} saved to this account.</div>}
      </div>
      <label className="check"><input type="checkbox" onChange={(e) => setCopied(e.target.checked || copied)} />I have stored this recovery code somewhere safe.</label>
      <button className="btn btn-primary btn-lg btn-block" disabled={!copied} onClick={() => router.push("/dashboard")}>Continue to my dashboard</button>
    </AuthLayout>;
  }

  return <AuthLayout title="Create your account" lead="Keep your screenings together and compare them over time. Only a username and password are required.">
    <form className="form-stack" onSubmit={submit} noValidate>
      <div className="field"><label htmlFor="username">Username</label><input id="username" name="username" autoComplete="username" required aria-invalid={!!errors.username} />{errors.username && <small className="error">{errors.username}</small>}</div>
      <div className="field"><label htmlFor="display_name">Display name <span className="t-small">(optional)</span></label><input id="display_name" name="display_name" autoComplete="name" maxLength={120} /></div>
      <div className="field"><label htmlFor="email">E-mail <span className="t-small">(optional, shown on reports only)</span></label><input id="email" name="email" type="email" autoComplete="email" aria-invalid={!!errors.email} />{errors.email && <small className="error">{errors.email}</small>}</div>
      <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} aria-invalid={!!errors.password} /><small>At least 10 characters. A phrase of several words works well.</small>{errors.password && <small className="error">{errors.password}</small>}</div>
      <div className="field"><label htmlFor="confirm">Confirm password</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" required aria-invalid={!!errors.confirm} />{errors.confirm && <small className="error">{errors.confirm}</small>}</div>
      {errors.form && <div className="alert alert-bad" role="alert"><AlertTriangle size={16} />{errors.form}</div>}
      <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>{busy ? <span className="spinner" /> : "Create account"}</button>
      <p className="auth-alt">Already registered? <Link href="/login">Sign in</Link></p>
    </form>
  </AuthLayout>;
}
