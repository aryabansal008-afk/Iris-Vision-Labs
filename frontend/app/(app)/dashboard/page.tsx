"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Eye, History, Play, ShieldCheck, Sparkles } from "lucide-react";
import { ApiError, fetchAssessmentResult, listAssessments, type AssessmentList, type AssessmentResult } from "@iris/api-client";
import { ResultView } from "@/components/app/result-view";
import { describeError, useAuth } from "@/lib/auth";

export default function DashboardPage() {
  const auth = useAuth();
  const [list, setList] = useState<AssessmentList | null>(null);
  const [latest, setLatest] = useState<AssessmentResult | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (auth.status !== "ready") return;
    let active = true;
    listAssessments().then(async (data) => {
      if (!active) return;
      setList(data);
      const done = data.items.find((item) => item.status === "COMPLETED");
      if (done) {
        const result = await fetchAssessmentResult(done.id).catch(() => null);
        if (active && result) setLatest(result.result);
      }
    }).catch((e) => { if (active) { if (e instanceof ApiError && e.status === 401) setList({ items: [], total: 0, in_progress: null }); else setError(describeError(e)); } });
    return () => { active = false; };
  }, [auth.status]);

  const name = auth.principal?.username;
  const completed = list?.items.filter((item) => item.status === "COMPLETED") ?? [];
  const latestItem = completed[0];
  const isGuest = auth.status === "ready" && !auth.isUser;

  return <>
    <div className="app-header">
      <div><p className="t-label">Dashboard</p><h1 className="t-display">{name && auth.isUser ? `Hello, ${name}` : "Your vision screening"}</h1><p className="t-body">{isGuest ? "You are browsing as a guest. Screenings run now will be saved to an account if you sign in afterwards." : "Start a guided assessment, review your last result, or compare visits."}</p></div>
      <div className="btn-row">
        {list?.in_progress ? <Link href="/assess" className="btn btn-primary btn-lg"><Play size={16} />Resume assessment</Link> : <Link href="/assess" className="btn btn-primary btn-lg"><Play size={16} />Start vision assessment</Link>}
        {isGuest && <Link href="/register" className="btn btn-secondary btn-lg">Create account</Link>}
      </div>
    </div>

    {error && <div className="alert alert-bad" role="alert">{error}</div>}

    <section className="stat-row" aria-label="Summary" style={{ marginBottom: 16 }}>
      <div className="stat"><b>{list ? completed.length : "–"}</b><span>completed assessments</span></div>
      <div className="stat"><b>{latestItem?.summary.flags ?? "–"}</b><span>flags in latest result</span></div>
      <div className="stat"><b style={{ textTransform: "capitalize", fontSize: "1.35rem", lineHeight: "2rem" }}>{latestItem?.summary.reliability ?? "–"}</b><span>latest reliability</span></div>
      <div className="stat"><b style={{ fontSize: "1.35rem", lineHeight: "2rem" }}>{latestItem ? new Date(latestItem.completed_at ?? latestItem.created_at).toLocaleDateString() : "–"}</b><span>last screening</span></div>
    </section>

    {!list && !error && <div className="grid grid-2"><div className="skeleton" style={{ height: 220 }} /><div className="skeleton" style={{ height: 220 }} /></div>}

    {list && completed.length === 0 && <div className="grid grid-3">
      <section className="card span-2">
        <p className="t-label">What happens</p>
        <h2 className="t-title" style={{ margin: "6px 0 10px" }}>Up to eight screens; you choose which</h2>
        <ul className="list-plain">
          <li><Eye size={15} />Distance and near visual acuity with a tumbling E and the four arrow keys, one eye at a time. The distance chart runs at any measured 1.5–6 m path (a mirror is optional).</li>
          <li><Eye size={15} />Contrast sensitivity with the same letter fading toward white.</li>
          <li><Eye size={15} />Colour vision with fourteen IRIS plates, and an astigmatism clock dial.</li>
          <li><Eye size={15} />Amsler grid for central distortion, plus two optional webcam photo checks (eye alignment, pupil reflex) measured on your device.</li>
        </ul>
        <div className="card-foot"><span className="t-small">You will need a ruler, a tape measure and a quiet, evenly lit room; a dark room for the pupil photo.</span><Link href="/assess" className="btn btn-secondary">Begin<ArrowUpRight size={16} /></Link></div>
      </section>
      <section className="card card-muted" style={{ alignSelf: "start" }}>
        <ShieldCheck size={22} style={{ color: "var(--accent)" }} />
        <h3 className="t-subtitle" style={{ margin: "10px 0 6px" }}>What IRIS is not</h3>
        <p className="t-small">Not a diagnosis, not a prescription and not a substitute for an eye examination. A clear screen does not rule out eye disease.</p>
      </section>
    </div>}

    {list && latestItem && <section className="app-section">
      <div className="app-section-head">
        <div><p className="t-label">Latest result</p><h2 className="t-title">{new Date(latestItem.completed_at ?? latestItem.created_at).toLocaleString()}</h2></div>
        <div className="btn-row"><Link href={`/results/${latestItem.id}`} className="btn btn-secondary btn-sm">Open</Link><Link href="/history" className="btn btn-ghost btn-sm"><History size={14} />All visits</Link></div>
      </div>
      {latest ? <ResultView result={latest} assessmentId={latestItem.id} compact /> : <div className="skeleton" style={{ height: 240 }} />}
    </section>}

    {auth.status === "ready" && auth.principal?.is_demo && <div className="alert" style={{ marginTop: 16 }}><Sparkles size={16} /><span>You are signed in to the shared demo account, which cannot store personal screenings. <Link href="/monitor">Open the synthetic Monitor archive</Link> or sign out and create your own account.</span></div>}
  </>;
}
