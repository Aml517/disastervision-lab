import type { Metadata } from "next";
import { StatisticsView } from "@/components/dataset/statistics-view";

export const metadata: Metadata = {
  title: "Dataset Statistics — DisasterVision Lab",
};

export default function StatisticsPage() {
  return <StatisticsView />;
}
