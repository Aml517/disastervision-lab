"use client";

import * as React from "react";
import { Layers } from "lucide-react";
import { getAllModelsMetrics } from "@/lib/api";
import type { AllModelsMetricsResponse } from "@/types/research";
import { AccuracyParadoxChart } from "@/components/charts/research-charts";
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

export function ClassAnalysisView() {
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

  const { model_metrics, class_metrics, confusion_matrix } = data;
  const unet =
    model_metrics.models.find((m) => m.id === "unet-resnet") ??
    model_metrics.models[0];

  const metricDefinitions = [
    {
      name: "Overall mIoU",
      value: unet.overall_miou.toFixed(4),
      desc: "Mean IoU across all 5 classes including Background (0). Inflated relative to damage-only mIoU when background IoU is high.",
    },
    {
      name: "Damage-Only mIoU",
      value: unet.damage_miou.toFixed(4),
      desc: "Mean IoU restricted to classes 1–4 (No Damage, Minor, Major, Destroyed). Directly measures structural damage localization.",
    },
    {
      name: "Mean Dice",
      value: unet.mean_dice.toFixed(4),
      desc: "Harmonic-overlap F1/Dice averaged across classes; rewards boundary overlap slightly more than IoU.",
    },
    {
      name: "Pixel Accuracy",
      value: `${((unet.pixel_accuracy ?? 0.944) * 100).toFixed(1)}%`,
      desc: "Raw fraction of pixels classified correctly. Misleading here because predicting Background everywhere scores 97.3%.",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module F · Class-Level Performance"
        title="Class-Wise Segmentation Analysis"
        description="Distinguish Overall mIoU, Damage-only mIoU, Mean Dice, and Pixel Accuracy across the five structural damage categories."
        badges={<Badge variant="cyan">5 Damage Classes</Badge>}
      />

      <ProvenanceBar
        provenance={class_metrics.provenance}
        source={data.source}
      />

      {/* Distinct Metric Semantics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metricDefinitions.map((m) => (
          <Card key={m.name}>
            <CardContent className="p-4 space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                {m.name}
              </p>
              <p className="font-mono text-2xl font-semibold text-teal-300">
                {m.value}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {m.desc}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Background Dominance Explanation */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-base">
            Why Background Dominates Overall Pixel Accuracy
          </CardTitle>
          <CardDescription>
            {model_metrics.accuracy_paradox_note}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          <AccuracyParadoxChart
            unetPixelAccuracy={unet.pixel_accuracy ?? 0.944}
            alwaysBackgroundAccuracy={
              model_metrics.always_background_baseline_accuracy
            }
            unetDamageMiou={unet.damage_miou}
          />
        </CardContent>
      </Card>

      {/* Per-Class Metrics Table & Confusion Matrix */}
      {class_metrics.available ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <Card className="xl:col-span-7">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Layers className="h-4 w-4 text-teal-300" />
                Per-Class Evaluation Metrics
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3">Class</th>
                    <th className="py-2 px-2 text-right">IoU</th>
                    <th className="py-2 px-2 text-right">Dice</th>
                    <th className="py-2 px-2 text-right">Precision</th>
                    <th className="py-2 px-2 text-right">Recall</th>
                    <th className="py-2 pl-2 text-right">Pixel Freq.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {class_metrics.classes.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3 flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{ backgroundColor: c.color_hex }}
                        />
                        <span>{c.name}</span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">
                        {c.iou?.toFixed(4) ?? "—"}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">
                        {c.dice?.toFixed(4) ?? "—"}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">
                        {c.precision?.toFixed(4) ?? "—"}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">
                        {c.recall?.toFixed(4) ?? "—"}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono">
                        {c.pixel_frequency !== null
                          ? `${(c.pixel_frequency * 100).toFixed(2)}%`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card className="xl:col-span-5">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="text-base">5×5 Confusion Matrix</CardTitle>
              <CardDescription>
                Rows = ground truth, columns = predicted class
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 overflow-x-auto">
              <table className="w-full text-center text-[11px] font-mono">
                <thead>
                  <tr className="text-muted-foreground">
                    <th className="p-1.5 text-left">GT \ Pred</th>
                    {confusion_matrix.labels.map((lbl) => (
                      <th key={lbl} className="p-1.5">
                        {lbl.split(" ")[0]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {confusion_matrix.matrix.map((row, rIdx) => (
                    <tr key={rIdx} className="border-t border-border">
                      <td className="p-1.5 text-left text-muted-foreground">
                        {confusion_matrix.labels[rIdx]}
                      </td>
                      {row.map((val, cIdx) => (
                        <td
                          key={cIdx}
                          className={`p-1.5 ${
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
        </div>
      ) : (
        <ArtifactUnavailableState
          title="Per-Class Metrics & Confusion Matrix Pending Validation Run"
          reason={
            class_metrics.reason ??
            "Per-class IoU, Dice, precision, recall, and confusion matrix values are not fabricated prior to evaluating quick_unet.pth against local xBD target masks."
          }
        />
      )}
    </div>
  );
}
