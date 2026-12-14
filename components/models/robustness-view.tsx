"use client";

import * as React from "react";
import {
  AlertCircle,
  Info,
  Loader2,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  ApiError,
  getAllModelsMetrics,
  runRobustnessPerturbations,
} from "@/lib/api";
import type {
  RobustnessArtifact,
  RobustnessInferenceResponse,
} from "@/types/research";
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

export function RobustnessView() {
  const [artifact, setArtifact] = React.useState<RobustnessArtifact | null>(
    null
  );
  const [source, setSource] = React.useState<"api" | "artifact-fallback">(
    "artifact-fallback"
  );

  const [file, setFile] = React.useState<File | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [result, setResult] =
    React.useState<RobustnessInferenceResponse | null>(null);

  React.useEffect(() => {
    getAllModelsMetrics().then((res) => {
      setArtifact(res.robustness);
      setSource(res.source);
    });
  }, []);

  const handleRunPerturbations = async () => {
    if (!file) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await runRobustnessPerturbations(file);
      setResult(res);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          "Could not reach the FastAPI server to run real perturbation inference."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module H · Model Robustness"
        title="Input Perturbation & Inference Stability"
        description="Measure real prediction shifts and inference timings across deterministic brightness, contrast, downscaling, and noise perturbations."
        badges={<Badge variant="cyan">Deterministic Perturbation Suite</Badge>}
      />

      <ProvenanceBar provenance={artifact?.provenance} source={source} />

      <aside className="rounded-lg border border-cyan-500/30 bg-cyan-950/15 px-4 py-3 text-xs sm:text-sm flex items-start gap-2.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
        <p className="text-cyan-100/85">
          <strong>Scientific Distinction:</strong> Interactive tests below run
          actual PyTorch forward passes on your uploaded image and report exact
          pixel agreement with the unperturbed prediction. Dataset-wide
          robustness confidence intervals are not fabricated.
        </p>
      </aside>

      {/* Interactive Single-Image Perturbation Lab */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal-300" />
              <CardTitle>Single-Image Perturbation Lab (Live API)</CardTitle>
            </div>
            <Badge variant="default" className="font-mono">
              POST /api/inference/robustness
            </Badge>
          </div>
          <CardDescription>
            Tests brightness (0.85×, 1.15×), contrast (1.20×), resolution
            downscaling (64×64 → 128×128), and Gaussian noise (σ = 0.03)
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="flex flex-1 cursor-pointer items-center gap-3 rounded-md border border-dashed border-border bg-[#090f1a] px-4 py-2.5 text-xs hover:border-teal-500/50">
              <Upload className="h-4 w-4 text-teal-300 shrink-0" />
              <span className="truncate text-foreground">
                {file
                  ? file.name
                  : "Upload post-disaster RGB tile to test model stability"}
              </span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setErrorMsg(null);
                }}
              />
            </label>
            <Button
              type="button"
              onClick={handleRunPerturbations}
              disabled={!file || loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Running 6 Forward Passes…</span>
                </>
              ) : (
                <span>Run Perturbation Suite</span>
              )}
            </Button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-md border border-red-500/35 bg-red-950/25 p-3 text-xs text-red-200 flex items-start gap-2"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {result && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-[#090f1a] p-3 text-xs">
                <span className="text-muted-foreground">Baseline Timing:</span>
                <span className="font-mono text-teal-300">
                  {result.baseline.inference_time_ms} ms
                </span>
                <span className="text-muted-foreground">
                  Baseline Damage Pixels:
                </span>
                <span className="font-mono text-foreground">
                  {result.baseline.damage_pixel_pct.toFixed(2)}%
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {result.perturbations.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-md border border-border bg-[#090f1a] p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-foreground">
                        {p.label}
                      </span>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {p.inference_time_ms} ms
                      </Badge>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`data:image/png;base64,${p.overlay_png_b64}`}
                      alt={p.label}
                      className="w-full rounded border border-border object-contain"
                      style={{ imageRendering: "pixelated" }}
                    />
                    <div className="space-y-1 text-xs font-mono">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          Mask Agreement
                        </span>
                        <span className="text-teal-300">
                          {p.pixel_agreement_with_baseline_pct.toFixed(2)}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">
                          Damage Ratio Δ
                        </span>
                        <span className="text-foreground">
                          {p.damage_pct_delta >= 0 ? "+" : ""}
                          {p.damage_pct_delta.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {!artifact?.available && (
        <ArtifactUnavailableState
          title="Batch Dataset Robustness Benchmarks Not Yet Generated"
          reason={
            artifact?.reason ??
            "Dataset-wide perturbation curves require running a batch evaluation script against mounted xBD validation tiles."
          }
        />
      )}
    </div>
  );
}
