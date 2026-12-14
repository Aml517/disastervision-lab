import { DatabaseZap, Terminal } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface ArtifactUnavailableStateProps {
  title: string;
  reason: string;
  commandHint?: string;
}

export function ArtifactUnavailableState({
  title,
  reason,
  commandHint = "python backend/scripts/generate_artifacts.py --dataframe <xbd.csv> --dataset-dir <xbd_root> --checkpoint <quick_unet.pth>",
}: ArtifactUnavailableStateProps) {
  return (
    <Card className="border-border bg-card">
      <CardContent className="p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
            <DatabaseZap className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {reason}
            </p>
          </div>
        </div>

        <div className="rounded-md border border-border bg-[#080d16] p-3 space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-teal-300">
            <Terminal className="h-3.5 w-3.5" />
            Reproducible Artifact Generator
          </p>
          <pre className="overflow-x-auto text-xs font-mono text-slate-300">
            {commandHint}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}
