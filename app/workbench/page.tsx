import type { Metadata } from "next";
import { ExperimentalDisclaimer } from "@/components/dashboard/experimental-disclaimer";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { DamageWorkbench } from "@/components/workbench/damage-workbench";

export const metadata: Metadata = {
  title: "Damage Analysis Workbench — DisasterVision Lab",
};

export default function WorkbenchPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module D · Damage Analysis Workbench"
        title="Post-Disaster Segmentation Workbench"
        description="Upload post-disaster satellite imagery, run verified PyTorch U-Net segmentation, inspect colored class overlays, and export pixel statistics."
        badges={
          <>
            <Badge variant="default" className="font-mono">
              U-Net (ResNet)
            </Badge>
            <Badge variant="cyan" className="font-mono">
              128 × 128 RGB
            </Badge>
          </>
        }
      />

      <ExperimentalDisclaimer />

      <DamageWorkbench />
    </div>
  );
}
