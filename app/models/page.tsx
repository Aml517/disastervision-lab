import type { Metadata } from "next";
import { ModelEvaluationView } from "@/components/models/model-evaluation-view";

export const metadata: Metadata = {
  title: "Model Evaluation Center — DisasterVision Lab",
};

export default function ModelsPage() {
  return <ModelEvaluationView />;
}
