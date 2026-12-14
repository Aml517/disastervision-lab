"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  Database,
  FlaskConical,
  Layers,
  ScanLine,
} from "lucide-react";
import { getAllModelsMetrics, getDatasetSummary } from "@/lib/api";
import { EXPERIMENTAL_LIMITATIONS, PRODUCT_IDENTITY } from "@/lib/constants";
import { formatInteger } from "@/lib/utils";
import type {
  AllModelsMetricsResponse,
  DatasetSummaryArtifact,
  ClassDistributionArtifact,
} from "@/types/research";
import {
  AccuracyParadoxChart,
  ClassPixelDistributionChart,
  ModelComparisonChart,
} from "@/components/charts/research-charts";
import { ArtifactUnavailableState } from "@/components/dashboard/artifact-unavailable-state";
import { ExperimentalDisclaimer } from "@/components/dashboard/experimental-disclaimer";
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

export function OverviewWorkspace() {
  const [datasetData, setDatasetData] = React.useState<{
    summary: DatasetSummaryArtifact;
    class_distribution: ClassDistributionArtifact;
    source: "api" | "artifact-fallback";
  } | null>(null);
  const [metricsData, setMetricsData] = React.useState<
    (AllModelsMetricsResponse & { source: "api" | "artifact-fallback" }) | null
  >(null);

  React.useEffect(() => {
    let active = true;
    Promise.all([getDatasetSummary(), getAllModelsMetrics()]).then(
      ([ds, m]) => {
        if (!active) return;
        setDatasetData(ds);
        setMetricsData(m);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  if (!datasetData || !metricsData) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Research Overview"
          title={PRODUCT_IDENTITY.name}
          description={PRODUCT_IDENTITY.tagline}
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-lg border border-border bg-card"
            />
          ))}
        </div>
      </div>
    );
  }

  const { summary, class_distribution } = datasetData;
  const { model_metrics } = metricsData;
  const baseline =
    model_metrics.models.find((m) => m.id === "unet-resnet") ??
    model_metrics.models[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module A · Research Overview"
        title={PRODUCT_IDENTITY.name}
        description={PRODUCT_IDENTITY.tagline}
        badges={
          <>
            <Badge variant="default">xBD / xView2</Badge>
            <Badge variant="warning">Experimental Prototype</Badge>
          </>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link href="/workbench">
                <span>Open Damage Workbench</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/models/registry">
                <span>Model Registry</span>
              </Link>
            </Button>
          </div>
        }
      />

      <ExperimentalDisclaimer />

      <ProvenanceBar
        provenance={model_metrics.provenance}
        source={metricsData.source}
      />

      {/* Verified core project facts */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              DataFrame Samples
            </p>
            <p className="font-mono text-2xl font-semibold text-foreground">
              {formatInteger(summary.dataframe_sample_count)}
            </p>
            <p className="text-xs text-muted-foreground">
              Local tiles mounted:{" "}
              <span className="font-mono text-foreground">
                {formatInteger(summary.local_samples_available)}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Selected Baseline Model
            </p>
            <p className="font-mono text-lg font-semibold text-teal-300">
              {baseline.display_name}
            </p>
            <p className="text-xs text-muted-foreground">
              Checkpoint:{" "}
              <span className="font-mono text-foreground">
                {baseline.checkpoint_filename}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Model Parameters
            </p>
            <p className="font-mono text-2xl font-semibold text-foreground">
              {baseline.parameters ? formatInteger(baseline.parameters) : "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              Input:{" "}
              <span className="font-mono text-cyan-300">128 × 128 RGB</span> (0–1)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Output Classes
            </p>
            <p className="font-mono text-2xl font-semibold text-foreground">
              {summary.classes.length}
            </p>
            <p className="text-xs text-muted-foreground">
              Output tensor:{" "}
              <span className="font-mono text-foreground">[1, 5, 128, 128]</span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Model comparison + Accuracy paradox */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-teal-300" />
                <CardTitle>Preliminary Architecture Comparison</CardTitle>
              </div>
              <Badge variant="outline" className="text-[11px]">
                Uncontrolled Quick Experiments
              </Badge>
            </div>
            <CardDescription>
              Reported metrics across the four experimented segmentation
              architectures
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <ModelComparisonChart models={model_metrics.models} />
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ScanLine className="h-4 w-4 text-amber-300" />
                <CardTitle>Background Dominance Observation</CardTitle>
              </div>
              <Badge variant="warning">Accuracy Paradox</Badge>
            </div>
            <CardDescription>
              Why pixel accuracy alone cannot evaluate disaster damage
              segmentation
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            <AccuracyParadoxChart
              unetPixelAccuracy={baseline.pixel_accuracy ?? 0.944}
              alwaysBackgroundAccuracy={
                model_metrics.always_background_baseline_accuracy
              }
              unetDamageMiou={baseline.damage_miou}
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {model_metrics.accuracy_paradox_note}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Dataset taxonomy & class distribution */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-6">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-cyan-300" />
                <CardTitle>Semantic Segmentation Classes</CardTitle>
              </div>
              <Badge variant="cyan" className="font-mono">
                {summary.classes.length} Classes
              </Badge>
            </div>
            <CardDescription>
              Consistent label IDs and visualization palette across all
              modules
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <div className="divide-y divide-border rounded-md border border-border bg-[#090f1a]">
              {summary.classes.map((cls) => (
                <div
                  key={cls.id}
                  className="flex flex-col gap-1 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: cls.color_hex }}
                    />
                    <span className="font-mono text-xs text-muted-foreground">
                      [{cls.id}]
                    </span>
                    <span className="text-sm font-medium text-foreground">
                      {cls.name}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground sm:text-right">
                    {cls.description}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="xl:col-span-6 space-y-6">
          {class_distribution.available ? (
            <Card>
              <CardHeader className="border-b border-border pb-4">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-teal-300" />
                  <CardTitle>Dataset Pixel Distribution</CardTitle>
                </div>
                <CardDescription>
                  Computed from {summary.local_samples_available} scanned target
                  masks
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-5">
                <ClassPixelDistributionChart
                  classes={class_distribution.classes.map((c) => ({
                    id: c.id,
                    name: c.name,
                    color_hex: c.color_hex,
                    pixel_count: c.pixel_count ?? 0,
                    pixel_percentage: c.pixel_percentage ?? 0,
                  }))}
                />
              </CardContent>
            </Card>
          ) : (
            <ArtifactUnavailableState
              title="Dataset Class Distribution Pending Local Targets"
              reason={
                class_distribution.reason ??
                "Local xBD target masks are not mounted."
              }
            />
          )}

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-amber-300" />
                <CardTitle className="text-base">
                  Model Limitations & Research Notes
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-xs text-muted-foreground">
                {EXPERIMENTAL_LIMITATIONS.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
