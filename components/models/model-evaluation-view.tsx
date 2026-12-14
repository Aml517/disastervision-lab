"use client";

import * as React from "react";
import { ArrowUpDown, Cpu, FlaskConical } from "lucide-react";
import { getAllModelsMetrics } from "@/lib/api";
import { formatInteger } from "@/lib/utils";
import type {
  AllModelsMetricsResponse,
  ModelBenchmarkRecord,
} from "@/types/research";
import { ModelComparisonChart } from "@/components/charts/research-charts";
import { ProvenanceBar } from "@/components/dashboard/provenance-bar";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type SortKey = "overall_miou" | "damage_miou" | "mean_dice";

export function ModelEvaluationView() {
  const [data, setData] = React.useState<
    (AllModelsMetricsResponse & { source: "api" | "artifact-fallback" }) | null
  >(null);
  const [sortKey, setSortKey] = React.useState<SortKey>("overall_miou");
  const [selectedId, setSelectedId] = React.useState<string>("unet-resnet");

  React.useEffect(() => {
    getAllModelsMetrics().then(setData);
  }, []);

  if (!data) {
    return (
      <div className="h-48 animate-pulse rounded-lg border border-border bg-card" />
    );
  }

  const { model_metrics } = data;
  const sortedModels = [...model_metrics.models].sort(
    (a, b) => b[sortKey] - a[sortKey]
  );
  const selectedModel: ModelBenchmarkRecord =
    model_metrics.models.find((m) => m.id === selectedId) ??
    model_metrics.models[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module E · Model Evaluation Center"
        title="Architecture Benchmark Comparison"
        description="Compare preliminary multi-architecture experiments across Overall mIoU, Damage mIoU, and Mean Dice."
        badges={
          <>
            <Badge variant="warning">Preliminary Quick Experiments</Badge>
            <Badge variant="outline" className="font-mono">
              4 Architectures
            </Badge>
          </>
        }
      />

      <ProvenanceBar
        provenance={model_metrics.provenance}
        source={data.source}
      />

      <aside className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs sm:text-sm text-amber-100/85">
        <strong>Evaluation Caveat:</strong> These metrics reflect preliminary
        quick experiments rather than a controlled final benchmark. Per-class
        breakdown metrics and measured inference latencies remain blank where
        not yet recorded in controlled runs.
      </aside>

      {/* Interactive Chart + Sortable Table */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-5">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <FlaskConical className="h-4 w-4 text-teal-300" />
              Metric Comparison Chart
            </CardTitle>
            <CardDescription>
              Switch metrics to compare the four experimental models
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <ModelComparisonChart
              models={sortedModels}
              defaultMetric={sortKey}
            />
          </CardContent>
        </Card>

        <Card className="xl:col-span-7">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Architecture Metrics Table
                </CardTitle>
                <CardDescription>
                  Click a row to inspect configuration, limitations, and
                  checkpoint status
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["overall_miou", "Overall mIoU"],
                    ["damage_miou", "Damage mIoU"],
                    ["mean_dice", "Mean Dice"],
                  ] as const
                ).map(([key, label]) => (
                  <Button
                    key={key}
                    type="button"
                    size="sm"
                    variant={sortKey === key ? "subtle" : "outline"}
                    onClick={() => setSortKey(key)}
                    className="h-7 px-2.5 text-xs"
                  >
                    <ArrowUpDown className="h-3 w-3" />
                    <span>{label}</span>
                  </Button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th className="py-2.5 pr-3 font-medium">Architecture</th>
                  <th className="py-2.5 px-3 font-medium text-right">
                    Overall mIoU
                  </th>
                  <th className="py-2.5 px-3 font-medium text-right">
                    Damage mIoU
                  </th>
                  <th className="py-2.5 px-3 font-medium text-right">
                    Mean Dice
                  </th>
                  <th className="py-2.5 px-3 font-medium text-right">
                    Pixel Acc.
                  </th>
                  <th className="py-2.5 pl-3 font-medium text-right">
                    Parameters
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sortedModels.map((m) => {
                  const active = m.id === selectedModel.id;
                  return (
                    <tr
                      key={m.id}
                      onClick={() => setSelectedId(m.id)}
                      className={`cursor-pointer transition-colors ${
                        active ? "bg-teal-500/10" : "hover:bg-muted/40"
                      }`}
                    >
                      <td className="py-3 pr-3">
                        <div className="font-medium text-foreground">
                          {m.display_name}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {m.encoder}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-foreground">
                        {m.overall_miou.toFixed(4)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-amber-300">
                        {m.damage_miou.toFixed(4)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-cyan-300">
                        {m.mean_dice.toFixed(4)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-muted-foreground">
                        {m.pixel_accuracy !== null
                          ? `${(m.pixel_accuracy * 100).toFixed(1)}%`
                          : "—"}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono text-muted-foreground">
                        {m.parameters ? formatInteger(m.parameters) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      {/* Selected architecture inspection card */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-teal-300" />
              <CardTitle>
                Selected Architecture: {selectedModel.display_name}
              </CardTitle>
            </div>
            <Badge
              variant={selectedModel.inference_ready ? "default" : "outline"}
            >
              {selectedModel.registry_status ?? "Preliminary"}
            </Badge>
          </div>
          <CardDescription>
            {selectedModel.evaluation_condition}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6 text-xs">
            <div className="rounded-md border border-border bg-[#090f1a] p-3">
              <dt className="text-muted-foreground">Input Specification</dt>
              <dd className="mt-1 font-mono text-foreground">
                {selectedModel.input_spec}
              </dd>
            </div>
            <div className="rounded-md border border-border bg-[#090f1a] p-3">
              <dt className="text-muted-foreground">Output Specification</dt>
              <dd className="mt-1 font-mono text-foreground">
                {selectedModel.output_spec}
              </dd>
            </div>
            <div className="rounded-md border border-border bg-[#090f1a] p-3">
              <dt className="text-muted-foreground">Checkpoint Artifact</dt>
              <dd className="mt-1 font-mono text-teal-300">
                {selectedModel.checkpoint_filename ?? "Not packaged"}
              </dd>
            </div>
            <div className="rounded-md border border-border bg-[#090f1a] p-3">
              <dt className="text-muted-foreground">Inference Time</dt>
              <dd className="mt-1 font-mono text-foreground">
                {selectedModel.inference_time_ms !== null
                  ? `${selectedModel.inference_time_ms} ms`
                  : "Measured interactively in Workbench"}
              </dd>
            </div>
          </dl>

          <div className="lg:col-span-6 space-y-2">
            <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Documented Limitations
            </h4>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              {selectedModel.limitations.map((lim) => (
                <li key={lim} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                  <span>{lim}</span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
