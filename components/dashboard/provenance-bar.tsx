import { FileCheck2 } from "lucide-react";
import type { ProvenanceMetadata } from "@/types/research";
import { Badge } from "@/components/ui/badge";

interface ProvenanceBarProps {
  provenance?: ProvenanceMetadata;
  source?: "api" | "artifact-fallback";
}

export function ProvenanceBar({ provenance, source }: ProvenanceBarProps) {
  if (!provenance) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-[#090f1a] px-4 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 font-medium text-teal-300">
          <FileCheck2 className="h-3.5 w-3.5" />
          Artifact Provenance
        </span>
        <span>
          Split:{" "}
          <span className="font-mono text-foreground">
            {provenance.dataset_split}
          </span>
        </span>
        <span>
          Resolution:{" "}
          <span className="font-mono text-foreground">
            {provenance.image_resolution}
          </span>
        </span>
        <span>
          Checkpoint:{" "}
          <span className="font-mono text-foreground">
            {provenance.model_checkpoint}
          </span>
        </span>
        <span>
          Evaluated:{" "}
          <span className="font-mono text-foreground">
            {provenance.evaluated_samples !== null
              ? provenance.evaluated_samples.toLocaleString()
              : "Metadata only"}
          </span>
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="font-mono text-[10px]">
          {provenance.experiment_id}
        </Badge>
        {source && (
          <Badge
            variant={source === "api" ? "default" : "secondary"}
            className="font-mono text-[10px]"
          >
            {source === "api" ? "Live FastAPI" : "Static JSON Artifact"}
          </Badge>
        )}
      </div>
    </div>
  );
}
