"use client";

import * as React from "react";
import { CheckCircle2, Cpu, XCircle } from "lucide-react";
import { getModelsRegistry } from "@/lib/api";
import { formatInteger } from "@/lib/utils";
import type { ModelBenchmarkRecord } from "@/types/research";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ModelRegistryView() {
  const [models, setModels] = React.useState<ModelBenchmarkRecord[]>([]);
  const [source, setSource] = React.useState<"api" | "artifact-fallback">(
    "artifact-fallback"
  );
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    getModelsRegistry().then((res) => {
      setModels(res.models);
      setSource(res.source);
      setLoaded(true);
    });
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module J · Model Registry"
        title="Segmentation Model Registry"
        description="Verified checkpoint availability, architecture specifications, preprocessing contracts, and experimental limitations."
        badges={
          <Badge variant={source === "api" ? "default" : "outline"}>
            {source === "api" ? "Live Registry API" : "Static Artifact Fallback"}
          </Badge>
        }
      />

      {!loaded ? (
        <div className="h-48 animate-pulse rounded-lg border border-border bg-card" />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {models.map((m) => (
            <Card key={m.id} className="flex flex-col">
              <CardHeader className="border-b border-border pb-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md border border-teal-500/30 bg-teal-500/10 text-teal-300">
                      <Cpu className="h-4 w-4" />
                    </div>
                    <div>
                      <CardTitle className="text-base">
                        {m.display_name}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {m.encoder}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge
                    variant={m.inference_ready ? "default" : "warning"}
                    className="font-mono text-[11px]"
                  >
                    {m.inference_ready ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <XCircle className="h-3 w-3" />
                    )}
                    <span>{m.registry_status ?? "Unverified"}</span>
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="pt-5 space-y-4 flex-1 text-xs">
                <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-md border border-border bg-[#090f1a] p-2.5">
                    <dt className="text-muted-foreground">Parameters</dt>
                    <dd className="mt-0.5 font-mono text-foreground">
                      {m.parameters ? formatInteger(m.parameters) : "Not recorded"}
                    </dd>
                  </div>
                  <div className="rounded-md border border-border bg-[#090f1a] p-2.5">
                    <dt className="text-muted-foreground">Checkpoint</dt>
                    <dd className="mt-0.5 font-mono text-teal-300">
                      {m.checkpoint_filename ?? "None packaged"}
                    </dd>
                  </div>
                  <div className="rounded-md border border-border bg-[#090f1a] p-2.5 sm:col-span-2">
                    <dt className="text-muted-foreground">
                      Input & Preprocessing Contract
                    </dt>
                    <dd className="mt-0.5 font-mono text-foreground">
                      {m.input_spec}
                    </dd>
                  </div>
                  <div className="rounded-md border border-border bg-[#090f1a] p-2.5 sm:col-span-2">
                    <dt className="text-muted-foreground">Output Classes</dt>
                    <dd className="mt-0.5 font-mono text-foreground">
                      {m.output_spec}
                    </dd>
                  </div>
                </dl>

                {m.runtime_status_message && (
                  <p className="rounded-md border border-border bg-muted/25 px-3 py-2 text-muted-foreground">
                    {m.runtime_status_message}
                  </p>
                )}

                <div className="space-y-1.5">
                  <p className="font-medium uppercase tracking-wider text-muted-foreground">
                    Limitations
                  </p>
                  <ul className="space-y-1 text-muted-foreground">
                    {m.limitations.map((lim) => (
                      <li key={lim} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                        <span>{lim}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
