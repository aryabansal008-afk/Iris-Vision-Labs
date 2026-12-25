import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Camera, Eye, FileText, ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import type { ReactNode } from "react";

/** Sign in, registration and recovery: a focused form beside one editorial photograph. */
export function AuthLayout({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return <div className="auth-page">
    <aside className="auth-side" aria-hidden="true">
      <div className="auth-side-media"><Image src="/images/iris-exam-editorial.jpg" alt="" fill sizes="50vw" priority /></div>
      <div className="auth-side-copy">
        <p className="t-label">IRIS · Vision care without barriers</p>
        <h2>Preliminary vision screening you can keep track of.</h2>
        <ul>
          <li><ShieldCheck size={17} />Screening only. Never a diagnosis or a prescription, and every limit is written on the report.</li>
          <li><Camera size={17} />Camera frames stay in your browser. Only a few numbers are sent.</li>
          <li><FileText size={17} />Results stay with your account so you can compare visits and take a report to an eye-care professional.</li>
        </ul>
      </div>
    </aside>
    <div className="auth-main">
      <header className="auth-top">
        <Link href="/" className="brand" aria-label="IRIS home"><span className="brand-mark"><Eye size={17} aria-hidden="true" /></span><span className="brand-word">iris<em>.</em></span></Link>
        <div className="btn-row"><Link href="/" className="btn btn-ghost btn-sm"><ArrowLeft size={14} />Back to IRIS</Link><ThemeToggle /></div>
      </header>
      <main className="auth-panel fade-in">
        <div>
          <p className="t-label">Your IRIS account</p>
          <h1 className="t-display">{title}</h1>
          <p className="t-body auth-lead">{lead}</p>
        </div>
        {children}
      </main>
    </div>
  </div>;
}
