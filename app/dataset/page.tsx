import type { Metadata } from "next";
import { DatasetExplorerView } from "@/components/dataset/dataset-explorer-view";

export const metadata: Metadata = {
  title: "Dataset Explorer — DisasterVision Lab",
};

export default function DatasetPage() {
  return <DatasetExplorerView />;
}
