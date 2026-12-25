import type { Metadata } from "next";
import { AssessmentFlow } from "@/components/assessment/assessment-flow";

export const metadata: Metadata = { title: "IRIS vision assessment", robots: { index: false } };

export default function AssessPage() {
  return <AssessmentFlow />;
}
