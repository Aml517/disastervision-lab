import type { Metadata } from "next";
import { ResearchReportsView } from "@/components/reports/research-reports-view";

export const metadata: Metadata = {
  title: "Research Reports — DisasterVision Lab",
};

export default function ReportsPage() {
  return <ResearchReportsView />;
}
