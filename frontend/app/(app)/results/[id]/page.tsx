"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { ApiError, fetchAssessmentResult, type AssessmentResult } from "@iris/api-client";
import { ResultView } from "@/components/app/result-view";
import { describeError } from "@/lib/auth";

export default function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [state, setState] = useState<{ kind: "loading" } | { kind: "ready"; result: AssessmentResult } | { kind: "error"; message: string; status?: number }>({ kind: "loading" });
  useEffect(() => {
    let active = true;
    fetchAssessmentResult(id).then((data) => { if (active) setState({ kind: "ready", result: data.result }); })
      .catch((e) => { if (active) setState({ kind: "error", message: describeError(e), status: e instanceof ApiError ? e.status : undefined }); });
    return () => { active = false; };
  }, [id]);
  return <>
    <div className="app-header no-print">
      <div><p className="t-label">Screening result</p><h1 className="t-display">Your vision screening</h1></div>
      <Link href="/history" className="btn btn-ghost"><ArrowLeft size={16} />History</Link>
    </div>
    {state.kind === "loading" && <div className="grid" style={{ gap: 16 }}><div className="skeleton" style={{ height: 160 }} /><div className="skeleton" style={{ height: 240 }} /></div>}
    {state.kind === "error" && <div className="empty"><AlertTriangle size={28} /><h2 className="t-title">{state.status === 401 ? "Sign in to see this result" : state.status === 404 ? "This result is not in your account" : "The result could not be loaded"}</h2><p className="t-body">{state.message}</p><div className="btn-row">{state.status === 401 ? <Link className="btn btn-primary" href={`/login?next=/results/${id}`}>Sign in</Link> : <Link className="btn btn-primary" href="/dashboard">Go to dashboard</Link>}</div></div>}
    {state.kind === "ready" && <ResultView result={state.result} assessmentId={id} />}
  </>;
}
