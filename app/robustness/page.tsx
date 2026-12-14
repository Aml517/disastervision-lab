import type { Metadata } from "next";
import { RobustnessView } from "@/components/models/robustness-view";

export const metadata: Metadata = {
  title: "Model Robustness — DisasterVision Lab",
};

export default function RobustnessPage() {
  return <RobustnessView />;
}
