"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { AlertTriangle, Check, KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { ApiError, changePassword, fetchProfile, updateProfile, type Profile } from "@iris/api-client";
import { describeError, useAuth } from "@/lib/auth";

const PREFERENCES: Array<{ id: string; label: string }> = [
  { id: "larger_text", label: "Larger text" },
  { id: "high_contrast", label: "High contrast" },
  { id: "reduced_motion", label: "Reduced motion" },
  { id: "spoken_instructions", label: "Spoken instructions" },
  { id: "simplified_language", label: "Simplified language" },
];

export default function SettingsPage() {
  const auth = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState<{ kind: "ok" | "bad"; text: string } | null>(null);
  const [recovery, setRecovery] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (auth.status !== "ready" || !auth.isUser) return;
    fetchProfile().then(setProfile).catch(() => setProfile(null));
  }, [auth.status, auth.isUser]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    const form = new FormData(event.currentTarget);
    setBusy(true); setStatus(null);
    try {
      const updated = await updateProfile({
        display_name: String(form.get("display_name") || "").trim() || null,
        email: String(form.get("email") || "").trim() || null,
        locale: (form.get("locale") as "en" | "hi") || "en",
        accessibility_preferences: PREFERENCES.filter((p) => form.get(`pref_${p.id}`) === "on").map((p) => p.id),
      });
      setProfile(updated);
      setStatus({ kind: "ok", text: "Profile saved." });
    } catch (e) { setStatus({ kind: "bad", text: describeError(e) }); }
    finally { setBusy(false); }
  }
  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = String(form.get("new_password"));
    if (next.length < 10) { setStatus({ kind: "bad", text: "Use at least 10 characters for the new password." }); return; }
    if (next !== String(form.get("confirm"))) { setStatus({ kind: "bad", text: "The new passwords do not match." }); return; }
    setBusy(true); setStatus(null);
    try {
      const result = await changePassword({ current_password: String(form.get("current_password")), new_password: next });
      setRecovery(result.recovery_code);
      setStatus({ kind: "ok", text: result.message });
      (event.target as HTMLFormElement).reset();
    } catch (e) { setStatus({ kind: "bad", text: e instanceof ApiError && e.status === 401 ? "The current password is incorrect." : describeError(e) }); }
    finally { setBusy(false); }
  }

  if (auth.status === "ready" && !auth.isUser) {
    return <div className="empty"><UserRound size={28} /><h1 className="t-title">Settings need an account</h1><p className="t-body">Guests have no profile to edit. Sign in or create an account to manage preferences and your password.</p><div className="btn-row"><Link href="/login?next=/settings" className="btn btn-secondary">Sign in</Link><Link href="/register" className="btn btn-primary">Create account</Link></div></div>;
  }
  return <>
    <div className="app-header"><div><p className="t-label">Settings</p><h1 className="t-display">Profile and preferences</h1><p className="t-body">Your details appear on printable reports. Preferences apply when you are signed in on any device.</p></div></div>
    {status && <div className={`alert ${status.kind === "ok" ? "alert-ok" : "alert-bad"}`} role="status" style={{ marginBottom: 16 }}>{status.kind === "ok" ? <Check size={16} /> : <AlertTriangle size={16} />}{status.text}</div>}
    {recovery && <div className="card" style={{ marginBottom: 16, display: "grid", gap: 10 }}><p className="t-label">New recovery code</p><div className="recovery-code">{recovery}</div><p className="t-small">The previous code no longer works. Store this one safely; it is shown once.</p></div>}
    {!profile && <div className="skeleton" style={{ height: 240 }} />}
    {profile && <div className="grid grid-2">
      <form className="card form-stack" onSubmit={saveProfile}>
        <div className="card-head" style={{ marginBottom: 0 }}><div><p className="t-label">Personal information</p><h2 className="t-title">{profile.username}</h2></div><UserRound size={20} /></div>
        <div className="field"><label htmlFor="display_name">Display name</label><input id="display_name" name="display_name" defaultValue={profile.display_name ?? ""} maxLength={120} disabled={profile.is_demo} /></div>
        <div className="field"><label htmlFor="email">E-mail</label><input id="email" name="email" type="email" defaultValue={profile.email ?? ""} disabled={profile.is_demo} /><small>Optional. Shown on printable reports only; IRIS does not send e-mail.</small></div>
        <div className="field"><label htmlFor="locale">Assistant reply language</label><select id="locale" name="locale" defaultValue={profile.locale}><option value="en">English</option><option value="hi">Hindi (unreviewed)</option></select></div>
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 8 }}><legend className="t-label" style={{ marginBottom: 8 }}>Accessibility</legend>{PREFERENCES.map((pref) => <label key={pref.id} className="check"><input type="checkbox" name={`pref_${pref.id}`} defaultChecked={profile.accessibility_preferences.includes(pref.id)} />{pref.label}</label>)}</fieldset>
        <div className="card-foot"><span className="t-small">Member since {new Date(profile.created_at).toLocaleDateString()}</span><button className="btn btn-primary" disabled={busy}>Save profile</button></div>
      </form>
      <div className="grid" style={{ alignContent: "start" }}>
        <form className="card form-stack" onSubmit={savePassword}>
          <div className="card-head" style={{ marginBottom: 0 }}><div><p className="t-label">Security</p><h2 className="t-title">Change password</h2></div><KeyRound size={20} /></div>
          {profile.is_demo ? <p className="t-small">The shared demo account&apos;s password is fixed.</p> : <>
            <div className="field"><label htmlFor="current_password">Current password</label><input id="current_password" name="current_password" type="password" autoComplete="current-password" required /></div>
            <div className="field"><label htmlFor="new_password">New password</label><input id="new_password" name="new_password" type="password" autoComplete="new-password" required minLength={10} /></div>
            <div className="field"><label htmlFor="confirm">Confirm new password</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" required /></div>
            <button className="btn btn-secondary" disabled={busy}>Update password</button>
          </>}
        </form>
        <section className="card card-muted">
          <ShieldCheck size={20} style={{ color: "var(--accent)" }} />
          <h3 className="t-subtitle" style={{ margin: "10px 0 6px" }}>Privacy</h3>
          <ul className="list-plain">
            <li><Check size={14} />Camera frames and face landmarks are processed in your browser and never uploaded.</li>
            <li><Check size={14} />Stored data: your answers, calibration values and the scored results of each assessment.</li>
            <li><Check size={14} />Recovery code status: {profile.has_recovery_code ? "issued" : "none"}.</li>
          </ul>
        </section>
      </div>
    </div>}
  </>;
}
