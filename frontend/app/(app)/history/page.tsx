"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, History } from "lucide-react";
import { ApiError, listAssessments, type AssessmentList } from "@iris/api-client";
import { describeError, useAuth } from "@/lib/auth";

const STATUS_BADGE: Record<string, string> = { COMPLETED: "badge-ok", IN_PROGRESS: "badge-info", CALIBRATED: "badge-info", CONSENTED: "badge-info", CREATED: "", CANCELLED: "", EXPIRED: "badge-warn" };

export default function HistoryPage() {
  const auth = useAuth();
  const [list, setList] = useState<AssessmentList | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (auth.status !== "ready") return;
    let active = true;
    listAssessments().then((data) => { if (active) setList(data); })
      .catch((e) => { if (!active) return; if (e instanceof ApiError && e.status === 401) setList({ items: [], total: 0, in_progress: null }); else setError(describeError(e)); });
    return () => { active = false; };
  }, [auth.status]);
  const completed = list?.items.filter((item) => item.status === "COMPLETED") ?? [];
  const previous = completed[1];
  return <>
    <div className="app-header">
      <div><p className="t-label">History</p><h1 className="t-display">Assessment history</h1><p className="t-body">Every assessment you ran, with the flags and reliability of each completed one. Open two visits to compare them side by side.</p></div>
      <Link href="/assess" className="btn btn-primary">New assessment<ArrowUpRight size={16} /></Link>
    </div>
    {error && <div className="alert alert-bad" role="alert">{error}</div>}
    {!list && !error && <div className="skeleton" style={{ height: 240 }} />}
    {list && list.items.length === 0 && <div className="empty"><History size={28} /><h2 className="t-title">No assessments yet</h2><p className="t-body">{auth.isUser ? "Your completed screenings will appear here." : "Sign in to see assessments saved to your account, or start one now as a guest."}</p><div className="btn-row">{!auth.isUser && <Link href="/login" className="btn btn-secondary">Sign in</Link>}<Link href="/assess" className="btn btn-primary">Start an assessment</Link></div></div>}
    {list && list.items.length > 0 && <>
      {completed.length >= 2 && previous && <div className="alert" style={{ marginBottom: 16 }}><span>Compare your latest result with the one before it: <Link href={`/results/${completed[0]!.id}`}>{new Date(completed[0]!.completed_at ?? "").toLocaleDateString()}</Link> vs <Link href={`/results/${previous.id}`}>{new Date(previous.completed_at ?? "").toLocaleDateString()}</Link>. Flags: {completed[0]!.summary.flags} vs {previous.summary.flags}.</span></div>}
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="table">
          <thead><tr><th>Date</th><th>Status</th><th>Tests</th><th>Summary</th><th>Reliability</th><th /></tr></thead>
          <tbody>{list.items.map((item) => <tr key={item.id}>
            <td><span className="row-link">{new Date(item.completed_at ?? item.created_at).toLocaleString()}</span></td>
            <td><span className={`badge ${STATUS_BADGE[item.status] ?? ""}`}>{item.status.replace("_", " ").toLowerCase()}</span></td>
            <td className="t-small">{item.modules.map((m) => m.replace(/_/g, " ")).join(", ")}</td>
            <td>{item.summary.headline ?? "—"}</td>
            <td style={{ textTransform: "capitalize" }}>{item.summary.reliability ?? "—"}</td>
            <td>{item.status === "COMPLETED" ? <Link className="btn btn-secondary btn-sm" href={`/results/${item.id}`}>Open</Link> : ["CREATED", "CONSENTED", "CALIBRATED", "IN_PROGRESS"].includes(item.status) ? <Link className="btn btn-primary btn-sm" href="/assess">Resume</Link> : null}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </>}
  </>;
}
