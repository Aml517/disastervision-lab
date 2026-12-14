import type { Metadata } from "next";
import { ErrorAnalysisView } from "@/components/models/error-analysis-view";

export const metadata: Metadata = {
  title: "Error Analysis — DisasterVision Lab",
};

export default function ErrorsPage() {
  return <ErrorAnalysisView />;
}
