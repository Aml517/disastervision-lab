import type { Metadata } from "next";
import { ClassAnalysisView } from "@/components/models/class-analysis-view";

export const metadata: Metadata = {
  title: "Class-Level Performance — DisasterVision Lab",
};

export default function ClassAnalysisPage() {
  return <ClassAnalysisView />;
}
