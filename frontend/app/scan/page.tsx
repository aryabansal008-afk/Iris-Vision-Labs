import type { Metadata } from "next";
import { ScanExperience } from "@/components/scan/scan-experience";

export const metadata: Metadata = {
  title: "IRIS Scan · Vision screening pilot",
  description: "An experimental, single-device vision screening experience.",
};

export default function ScanPage() {
  return <ScanExperience />;
}
