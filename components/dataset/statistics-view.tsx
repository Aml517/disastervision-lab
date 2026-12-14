"use client";

import * as React from "react";
import {
  AlertCircle,
  BarChart3,
  Download,
  Info,
  Loader2,
  Upload,
} from "lucide-react";
import {
  analyzeMaskStatistics,
  getDatasetSummary,
  getDisasterDistribution,
} from "@/lib/api";
import { formatInteger } from "@/lib/utils";
import type {
  ClassDistributionArtifact,
  DatasetSummaryArtifact,
  DisasterDistributionArtifact,
  MaskStatistics,
} from "@/types/research";
import { ClassPixelDistributionChart } from "@/components/charts/research-charts";
import { ArtifactUnavailableState } from "@/components/dashboard/artifact-unavailable-state";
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

export function StatisticsView() {
  const [summary, setSummary] = React.useState<DatasetSummaryArtifact | null>(
    null
  );
  const [classDist, setClassDist] =
    React.useState<ClassDistributionArtifact | null>(null);
  const [disasterDist, setDisasterDist] =
    React.useState<DisasterDistributionArtifact | null>(null);
  const [source, setSource] = React.useState<"api" | "artifact-fallback">(
    "artifact-fallback"
  );

  // Interactive Target Mask Analyzer
  const [maskFile, setMaskFile] = React.useState<File | null>(null);
  const [analyzing, setAnalyzing] = React.useState(false);
  const [maskStats, setMaskStats] = React.useState<MaskStatistics | null>(null);
  const [maskError, setMaskError] = React.useState<string | null>(null);

  React.useEffect(() => {
    Promise.all([getDatasetSummary(), getDisasterDistribution()]).then(
      ([ds, dist]) => {
        setSummary(ds.summary);
        setClassDist(ds.class_distribution);
        setDisasterDist(dist);
        setSource(ds.source);
      }
    );
  }, []);

  const handleAnalyzeMask = async () => {
    if (!maskFile) return;
    setAnalyzing(true);
    setMaskError(null);
    try {
      const res = await analyzeMaskStatistics(maskFile);
      setMaskStats(res.statistics);
    } catch (err) {
      setMaskError(
        err instanceof Error
          ? err.message
          : "Failed analyzing uploaded mask image."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const downloadCsv = (
    rows: { id: number; name: string; count: number | null; pct: number | null }[],
    filename: string
  ) => {
    const csvRows = [
      ["class_id", "class_name", "pixel_count", "pixel_percentage"],
      ...rows.map((r) => [
        String(r.id),
        r.name,
        String(r.count ?? ""),
        String(r.pct ?? ""),
      ]),
    ];
    const blob = new Blob([csvRows.map((r) => r.join(",")).join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module C · Dataset Statistics & Exploration"
        title="Dataset Statistics & Class Imbalance"
        description="Quantitative class proportions, disaster breakdown, and interactive target-mask pixel statistics."
        badges={
          summary && (
            <Badge variant="cyan" className="font-mono">
              {formatInteger(summary.dataframe_sample_count)} Indexed Samples
            </Badge>
          )
        }
      />

      <ProvenanceBar provenance={summary?.provenance} source={source} />

      {/* Pixel ratio vs geographic area scientific notice */}
      <aside className="rounded-lg border border-cyan-500/30 bg-cyan-950/15 px-4 py-3 text-xs sm:text-sm flex items-start gap-2.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
        <p className="text-cyan-100/85">
          <strong>Measurement Semantics:</strong> Pixel ratios reported here
          measure image pixel proportions only. They must not be interpreted as
          physical geographic area without verified ground-sampling distance
          (GSD) metadata.
        </p>
      </aside>

      {/* Artifact-backed dataset statistics */}
      {classDist?.available ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <Card className="xl:col-span-7">
            <CardHeader className="border-b border-border pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Class Pixel Distribution</CardTitle>
                  <CardDescription>
                    Background: {classDist.background_pixel_pct?.toFixed(2)}% ·
                    Damage Classes (1–4):{" "}
                    {classDist.damage_pixel_pct?.toFixed(2)}%
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    downloadCsv(
                      classDist.classes.map((c) => ({
                        id: c.id,
                        name: c.name,
                        count: c.pixel_count,
                        pct: c.pixel_percentage,
                      })),
                      "xbd_class_distribution.csv"
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="pt-5">
              <ClassPixelDistributionChart
                classes={classDist.classes.map((c) => ({
                  id: c.id,
                  name: c.name,
                  color_hex: c.color_hex,
                  pixel_count: c.pixel_count ?? 0,
                  pixel_percentage: c.pixel_percentage ?? 0,
                }))}
              />
            </CardContent>
          </Card>

          <Card className="xl:col-span-5">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle>Sample Distribution by Disaster</CardTitle>
              <CardDescription>
                Verified sample counts from mounted xBD DataFrame
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-2 max-h-72 overflow-y-auto">
              {disasterDist?.disasters.map((d) => (
                <div
                  key={d.disaster}
                  className="flex items-center justify-between rounded-md border border-border bg-[#090f1a] px-3 py-2 text-xs"
                >
                  <span className="font-mono text-foreground">
                    {d.disaster}
                  </span>
                  <span className="font-mono text-teal-300">
                    {d.sample_count} samples
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : (
        <ArtifactUnavailableState
          title="Batch Dataset Statistics Require Local xBD Targets"
          reason={
            classDist?.reason ??
            "Local xBD target mask files are not mounted. Global class pixel percentages and disaster distributions are not fabricated."
          }
        />
      )}

      {/* Interactive Local Target Mask Statistics Analyzer (live FastAPI endpoint) */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-teal-300" />
              <CardTitle>
                Interactive Target Mask Analyzer (Live API)
              </CardTitle>
            </div>
            <Badge variant="default" className="font-mono">
              POST /api/analysis/class-statistics
            </Badge>
          </div>
          <CardDescription>
            Upload any single-channel xBD segmentation mask PNG (class IDs 0–4)
            to compute exact pixel counts, background vs. damage pixel ratios,
            and downloadable CSV statistics.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="flex flex-1 cursor-pointer items-center gap-3 rounded-md border border-dashed border-border bg-[#090f1a] px-4 py-2.5 text-xs hover:border-teal-500/50">
              <Upload className="h-4 w-4 text-teal-300 shrink-0" />
              <span className="truncate text-foreground">
                {maskFile
                  ? maskFile.name
                  : "Select segmentation mask PNG (pixel values 0..4)"}
              </span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  setMaskFile(e.target.files?.[0] ?? null);
                  setMaskError(null);
                }}
              />
            </label>
            <Button
              type="button"
              onClick={handleAnalyzeMask}
              disabled={!maskFile || analyzing}
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing…</span>
                </>
              ) : (
                <span>Compute Mask Statistics</span>
              )}
            </Button>
          </div>

          {maskError && (
            <div
              role="alert"
              className="rounded-md border border-red-500/35 bg-red-950/25 p-3 text-xs text-red-200 flex items-start gap-2"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{maskError}</span>
            </div>
          )}

          {maskStats && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6 space-y-3">
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="rounded-md border border-border bg-[#090f1a] p-3">
                    <span className="text-muted-foreground">Dimensions</span>
                    <p className="mt-1 font-mono text-sm font-semibold text-foreground">
                      {maskStats.width} × {maskStats.height}
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-[#090f1a] p-3">
                    <span className="text-muted-foreground">Background</span>
                    <p className="mt-1 font-mono text-sm font-semibold text-slate-300">
                      {maskStats.background_pixel_pct.toFixed(2)}%
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-[#090f1a] p-3">
                    <span className="text-muted-foreground">Damage (1–4)</span>
                    <p className="mt-1 font-mono text-sm font-semibold text-teal-300">
                      {maskStats.damage_pixel_pct.toFixed(2)}%
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-border rounded-md border border-border bg-[#090f1a]">
                  {maskStats.classes.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{ backgroundColor: c.color_hex }}
                        />
                        <span>{c.name}</span>
                      </span>
                      <span className="font-mono text-muted-foreground">
                        {c.pixel_count.toLocaleString()} px (
                        {c.pixel_percentage.toFixed(2)}%)
                      </span>
                    </div>
                  ))}
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    downloadCsv(
                      maskStats.classes.map((c) => ({
                        id: c.id,
                        name: c.name,
                        count: c.pixel_count,
                        pct: c.pixel_percentage,
                      })),
                      "mask_statistics.csv"
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Mask CSV</span>
                </Button>
              </div>

              <div className="lg:col-span-6">
                <ClassPixelDistributionChart classes={maskStats.classes} />
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
