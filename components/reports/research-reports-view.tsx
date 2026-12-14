"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Printer,
} from "lucide-react";
import {
  exportResearchReport,
  getAllModelsMetrics,
  getDatasetSummary,
} from "@/lib/api";
import { EXPERIMENTAL_LIMITATIONS } from "@/lib/constants";
import { useResearchSession } from "@/lib/report-context";
import type {
  AllModelsMetricsResponse,
  DatasetSummaryArtifact,
} from "@/types/research";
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

export function ResearchReportsView() {
  const { latestInference, latestFilename } = useResearchSession();

  const [title, setTitle] = React.useState(
    "DisasterVision Lab — xBD Semantic Segmentation Experiment Report"
  );
  const [notes, setNotes] = React.useState(
    "Preliminary multi-architecture comparison and experimental U-Net (ResNet encoder) assessment on 128 × 128 RGB xBD tiles."
  );
  const [datasetSummary, setDatasetSummary] =
    React.useState<DatasetSummaryArtifact | null>(null);
  const [metrics, setMetrics] = React.useState<AllModelsMetricsResponse | null>(
    null
  );
  const [exportError, setExportError] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState<"json" | "csv" | null>(null);

  React.useEffect(() => {
    Promise.all([getDatasetSummary(), getAllModelsMetrics()]).then(
      ([ds, m]) => {
        setDatasetSummary(ds.summary);
        setMetrics(m);
      }
    );
  }, []);

  const handleExport = async (format: "json" | "csv") => {
    setExporting(format);
    setExportError(null);
    try {
      const blob = await exportResearchReport({
        title,
        notes,
        format,
        inference_analysis: latestInference?.statistics ?? null,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `disastervision_report.${format}`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      // Client-side fallback serialization using loaded verified artifacts when API is offline
      if (datasetSummary && metrics) {
        if (format === "json") {
          const payload = {
            report_title: title,
            generated_at: new Date().toISOString(),
            researcher_notes: notes,
            dataset_summary: datasetSummary,
            model_comparison: metrics.model_metrics.models,
            inference_analysis: latestInference?.statistics ?? null,
            experimental_limitations: EXPERIMENTAL_LIMITATIONS,
          };
          const blob = new Blob([JSON.stringify(payload, null, 2)], {
            type: "application/json",
          });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "disastervision_report.json";
          link.click();
          URL.revokeObjectURL(url);
        } else {
          const rows = [
            ["section", "key", "value"],
            ["meta", "report_title", title],
            ["dataset", "name", datasetSummary.dataset],
            [
              "dataset",
              "dataframe_sample_count",
              String(datasetSummary.dataframe_sample_count),
            ],
            ...metrics.model_metrics.models.map((m) => [
              "model_benchmark",
              m.display_name,
              `overall_mIoU=${m.overall_miou}; damage_mIoU=${m.damage_miou}; mean_dice=${m.mean_dice}`,
            ]),
          ];
          const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], {
            type: "text/csv;charset=utf-8;",
          });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "disastervision_report.csv";
          link.click();
          URL.revokeObjectURL(url);
        }
      } else {
        setExportError("Unable to export report before artifacts finish loading.");
      }
    } finally {
      setExporting(null);
    }
  };

  const downloadPng = (b64: string, filename: string) => {
    const link = document.createElement("a");
    link.href = `data:image/png;base64,${b64}`;
    link.download = filename;
    link.click();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module I · Research Reports"
        title="Research Report Builder & Export"
        description="Assemble reproducible experiment summaries combining dataset provenance, model benchmarks, active segmentation outputs, and experimental disclaimers."
        badges={<Badge variant="default">CSV · JSON · PDF (Print)</Badge>}
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => handleExport("csv")}
              disabled={exporting !== null}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => handleExport("json")}
              disabled={exporting !== null}
            >
              <FileJson className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / Save PDF</span>
            </Button>
          </div>
        }
      />

      {exportError && (
        <div
          role="alert"
          className="rounded-md border border-red-500/35 bg-red-950/25 p-3 text-xs text-red-200 flex items-start gap-2"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{exportError}</span>
        </div>
      )}

      {/* Report Metadata Controls */}
      <Card className="print:hidden">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-4 w-4 text-teal-300" />
            Report Configuration
          </CardTitle>
          <CardDescription>
            Customize title and researcher notes before exporting
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="report-title"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Report Title
            </label>
            <input
              id="report-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-[#090f1a] px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="report-notes"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Experiment Notes
            </label>
            <textarea
              id="report-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-md border border-border bg-[#090f1a] p-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </CardContent>
      </Card>

      {/* Printable Preview Sheet */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <CardTitle>{title}</CardTitle>
          <CardDescription>{notes}</CardDescription>
        </CardHeader>
        <CardContent className="pt-5 space-y-6 text-xs">
          {/* Active Workbench Segmentation Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                1. Selected Image & Predicted Segmentation
              </h3>
              {!latestInference && (
                <Link
                  href="/workbench"
                  className="text-xs text-cyan-300 underline print:hidden"
                >
                  Run segmentation in Damage Workbench →
                </Link>
              )}
            </div>

            {latestInference ? (
              <div className="space-y-4 rounded-md border border-border bg-[#090f1a] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Source Image:{" "}
                    <strong className="font-mono text-foreground">
                      {latestFilename ?? "Uploaded tile"}
                    </strong>
                  </span>
                  <div className="flex gap-2 print:hidden">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        downloadPng(
                          latestInference.mask_png_b64,
                          "report_mask.png"
                        )
                      }
                    >
                      <Download className="h-3 w-3" />
                      <span>Mask PNG</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        downloadPng(
                          latestInference.overlay_png_b64,
                          "report_overlay.png"
                        )
                      }
                    >
                      <Download className="h-3 w-3" />
                      <span>Overlay PNG</span>
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <p className="mb-1 text-muted-foreground">
                      Input (128 × 128 RGB)
                    </p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`data:image/png;base64,${latestInference.input_png_b64}`}
                      alt="Report input"
                      className="w-full rounded border border-border"
                      style={{ imageRendering: "pixelated" }}
                    />
                  </div>
                  <div>
                    <p className="mb-1 text-muted-foreground">Predicted Mask</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`data:image/png;base64,${latestInference.mask_png_b64}`}
                      alt="Report mask"
                      className="w-full rounded border border-border"
                      style={{ imageRendering: "pixelated" }}
                    />
                  </div>
                  <div>
                    <p className="mb-1 text-muted-foreground">Class Overlay</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`data:image/png;base64,${latestInference.overlay_png_b64}`}
                      alt="Report overlay"
                      className="w-full rounded border border-border"
                      style={{ imageRendering: "pixelated" }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {latestInference.statistics.classes.map((c) => (
                    <div
                      key={c.id}
                      className="rounded border border-border bg-card p-2 font-mono"
                    >
                      <p className="text-[11px] text-muted-foreground">
                        {c.name}
                      </p>
                      <p className="text-foreground">
                        {c.pixel_percentage.toFixed(2)}%
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="rounded-md border border-border bg-[#090f1a] p-3 text-muted-foreground">
                No active inference session attached. Run an image in the Damage
                Workbench to include its input, mask, overlay, and class
                distribution here.
              </p>
            )}
          </div>

          {/* Model Comparison */}
          {metrics && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                2. Preliminary Model Evaluation Summary
              </h3>
              <div className="overflow-x-auto rounded-md border border-border bg-[#090f1a]">
                <table className="w-full text-left">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th className="p-2.5">Model</th>
                      <th className="p-2.5 text-right">Overall mIoU</th>
                      <th className="p-2.5 text-right">Damage mIoU</th>
                      <th className="p-2.5 text-right">Mean Dice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-mono">
                    {metrics.model_metrics.models.map((m) => (
                      <tr key={m.id}>
                        <td className="p-2.5 font-sans text-foreground">
                          {m.display_name}
                        </td>
                        <td className="p-2.5 text-right">
                          {m.overall_miou.toFixed(4)}
                        </td>
                        <td className="p-2.5 text-right">
                          {m.damage_miou.toFixed(4)}
                        </td>
                        <td className="p-2.5 text-right">
                          {m.mean_dice.toFixed(4)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Mandatory Experimental Limitations */}
          <div className="space-y-2 rounded-md border border-amber-500/30 bg-amber-950/15 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              3. Experimental Limitations (Required Disclosure)
            </h3>
            <ul className="space-y-1.5 text-amber-100/85">
              {EXPERIMENTAL_LIMITATIONS.map((lim) => (
                <li key={lim}>• {lim}</li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
