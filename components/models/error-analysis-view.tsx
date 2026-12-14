"use client";

import * as React from "react";
import { AlertTriangle, Info } from "lucide-react";
import { getAllModelsMetrics } from "@/lib/api";
import { DAMAGE_CLASS_PALETTE } from "@/lib/constants";
import type { AllModelsMetricsResponse } from "@/types/research";
import { ArtifactUnavailableState } from "@/components/dashboard/artifact-unavailable-state";
import { ProvenanceBar } from "@/components/dashboard/provenance-bar";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ErrorAnalysisView() {
  const [data, setData] = React.useState<
    (AllModelsMetricsResponse & { source: "api" | "artifact-fallback" }) | null
  >(null);

  React.useEffect(() => {
    getAllModelsMetrics().then(setData);
  }, []);

  if (!data) {
    return (
      <div className="h-48 animate-pulse rounded-lg border border-border bg-card" />
    );
  }

  const { error_analysis, confusion_matrix } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module G · Error Analysis"
        title="Model Error & Failure-Mode Analysis"
        description="Inspect per-class false positives/false negatives, confusion patterns, and difficult satellite scenes."
        badges={<Badge variant="warning">Diagnostics</Badge>}
      />

      <ProvenanceBar
        provenance={error_analysis.provenance}
        source={data.source}
      />

      {/* Scientific explanation of class imbalance & rare classes */}
      <Card className="border-amber-500/25 bg-amber-950/10">
        <CardContent className="p-4 flex items-start gap-3 text-xs sm:text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div className="space-y-1">
            <p className="font-medium text-amber-200">
              Impact of Severe Class Imbalance & Rare Damage Categories
            </p>
            <p className="text-amber-100/80 leading-relaxed">
              In xBD satellite imagery, background pixels dominate each tile
              (evidenced by an always-background baseline achieving 97.3% pixel
              accuracy). Consequently, unweighted segmentation losses under-penalize
              errors on sparse structural classes (<strong>Minor Damage</strong>,{" "}
              <strong>Major Damage</strong>, <strong>Destroyed</strong>),
              yielding Damage mIoU of 0.0339 on the preliminary U-Net even when
              overall pixel accuracy is 94.4%.
            </p>
          </div>
        </CardContent>
      </Card>

      {error_analysis.available ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <Card className="xl:col-span-6">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-4 w-4 text-amber-300" />
                False-Positive & False-Negative Pixel Errors
              </CardTitle>
              <CardDescription>
                Pixel error counts computed from evaluated validation targets
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="divide-y divide-border rounded-md border border-border bg-[#090f1a]">
                {DAMAGE_CLASS_PALETTE.map((cls) => {
                  const fp =
                    error_analysis.false_positive_by_class.find(
                      (x) => x.id === cls.id
                    )?.false_positive_pixels ?? 0;
                  const fn =
                    error_analysis.false_negative_by_class.find(
                      (x) => x.id === cls.id
                    )?.false_negative_pixels ?? 0;
                  return (
                    <div
                      key={cls.id}
                      className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{ backgroundColor: cls.color_hex }}
                        />
                        <span className="font-medium text-foreground">
                          {cls.name}
                        </span>
                      </span>
                      <div className="flex items-center gap-4 font-mono">
                        <span className="text-amber-300">
                          FP: {fp.toLocaleString()}
                        </span>
                        <span className="text-red-300">
                          FN: {fn.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="xl:col-span-6">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="text-base">
                Difficult / High-Error Samples
              </CardTitle>
              <CardDescription>
                Samples ranked by highest pixel mismatch rate against ground
                truth
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-2 max-h-80 overflow-y-auto">
              {error_analysis.difficult_samples.map((s) => (
                <div
                  key={s.sample_id}
                  className="flex items-center justify-between rounded-md border border-border bg-[#090f1a] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono text-foreground">
                      {s.sample_id}
                    </span>
                    <span className="ml-2 text-teal-300">{s.disaster}</span>
                  </div>
                  <div className="font-mono text-red-300">
                    {(s.error_rate * 100).toFixed(2)}% error (
                    {s.mismatched_pixels.toLocaleString()} px)
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {confusion_matrix.available && (
            <Card className="xl:col-span-12">
              <CardHeader className="border-b border-border pb-3">
                <CardTitle className="text-base">
                  Confusion Matrix Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 overflow-x-auto">
                <table className="w-full text-center text-xs font-mono">
                  <thead>
                    <tr className="text-muted-foreground">
                      <th className="p-2 text-left">GT \ Pred</th>
                      {confusion_matrix.labels.map((lbl) => (
                        <th key={lbl} className="p-2">
                          {lbl}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {confusion_matrix.matrix.map((row, rIdx) => (
                      <tr key={rIdx} className="border-t border-border">
                        <td className="p-2 text-left text-muted-foreground">
                          {confusion_matrix.labels[rIdx]}
                        </td>
                        {row.map((val, cIdx) => (
                          <td
                            key={cIdx}
                            className={`p-2 ${
                              rIdx === cIdx
                                ? "bg-teal-500/15 text-teal-200 font-semibold"
                                : "text-muted-foreground"
                            }`}
                          >
                            {val.toLocaleString()}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <ArtifactUnavailableState
          title="Error Analysis Artifacts Require a Reproducible Validation Run"
          reason={
            error_analysis.reason ??
            "False-positive/false-negative pixel distributions and misclassified sample rankings are not invented. Run the reproducible artifact pipeline with local xBD targets and quick_unet.pth to generate real error_analysis.json."
          }
        />
      )}
    </div>
  );
}
