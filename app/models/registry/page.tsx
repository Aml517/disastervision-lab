import type { Metadata } from "next";
import { ModelRegistryView } from "@/components/models/model-registry-view";

export const metadata: Metadata = {
  title: "Model Registry — DisasterVision Lab",
};

export default function ModelRegistryPage() {
  return <ModelRegistryView />;
}
