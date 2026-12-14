"use client";

import * as React from "react";
import {
  Database,
  Eye,
  EyeOff,
  Search,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  getDatasetSamples,
  getDatasetSummary,
  getDisasterDistribution,
  getSampleMediaUrl,
} from "@/lib/api";
import { DAMAGE_CLASS_PALETTE } from "@/lib/constants";
import { formatInteger } from "@/lib/utils";
import type {
  DatasetSummaryArtifact,
  SampleRecord,
  SamplesPageResponse,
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

export function DatasetExplorerView() {
  const [summary, setSummary] = React.useState<DatasetSummaryArtifact | null>(
    null
  );
  const [disasters, setDisasters] = React.useState<string[]>([]);
  const [samplesPage, setSamplesPage] = React.useState<
    (SamplesPageResponse & { source: "api" | "artifact-fallback" }) | null
  >(null);

  const [search, setSearch] = React.useState("");
  const [selectedDisaster, setSelectedDisaster] = React.useState("all");
  const [selectedClass, setSelectedClass] = React.useState<number | null>(null);
  const [page, setPage] = React.useState(1);

  const [activeSample, setActiveSample] = React.useState<SampleRecord | null>(
    null
  );
  const [showTargetMask, setShowTargetMask] = React.useState(true);
  const [zoom, setZoom] = React.useState(1);

  React.useEffect(() => {
    Promise.all([getDatasetSummary(), getDisasterDistribution()]).then(
      ([ds, dist]) => {
        setSummary(ds.summary);
        if (dist.available) {
          setDisasters(dist.disasters.map((d) => d.disaster));
        }
      }
    );
  }, []);

  React.useEffect(() => {
    getDatasetSamples({
      search: search || undefined,
      disaster: selectedDisaster,
      damage_class: selectedClass,
      page,
      page_size: 12,
    }).then((res) => {
      setSamplesPage(res);
      if (res.items.length > 0 && !activeSample) {
        setActiveSample(res.items[0]);
      }
    });
  }, [search, selectedDisaster, selectedClass, page, activeSample]);

  const totalPages = samplesPage
    ? Math.max(1, Math.ceil(samplesPage.total_filtered / samplesPage.page_size))
    : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module B · Dataset Explorer"
        title="xBD / xView2 Dataset Explorer"
        description="Browse indexed satellite disaster samples, inspect pre-disaster vs. post-disaster pairs, and toggle ground-truth segmentation masks."
        badges={
          summary && (
            <>
              <Badge variant="cyan" className="font-mono">
                {formatInteger(summary.dataframe_sample_count)} DataFrame Samples
              </Badge>
              <Badge
                variant={
                  summary.local_samples_available > 0 ? "default" : "outline"
                }
                className="font-mono"
              >
                {formatInteger(summary.local_samples_available)} Local Mounted
              </Badge>
            </>
          )
        }
      />

      {samplesPage?.provenance && (
        <ProvenanceBar
          provenance={samplesPage.provenance}
          source={samplesPage.source}
        />
      )}

      {/* Search & filter controls */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter by sample ID, disaster, or filename..."
                className="h-9 w-full rounded-md border border-border bg-[#090f1a] pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div className="md:col-span-4">
              <select
                aria-label="Filter by disaster event"
                value={selectedDisaster}
                onChange={(e) => {
                  setSelectedDisaster(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-full rounded-md border border-border bg-[#090f1a] px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="all">
                  All Disaster Events ({disasters.length || "none mounted"})
                </option>
                {disasters.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                aria-label="Filter by damage class"
                value={selectedClass === null ? "all" : String(selectedClass)}
                onChange={(e) => {
                  setSelectedClass(
                    e.target.value === "all" ? null : Number(e.target.value)
                  );
                  setPage(1);
                }}
                className="h-9 w-full rounded-md border border-border bg-[#090f1a] px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="all">All Damage Categories</option>
                {DAMAGE_CLASS_PALETTE.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    [{c.id}] {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {!samplesPage?.available ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <ArtifactUnavailableState
              title="Local xBD Satellite Imagery Not Mounted"
              reason={
                samplesPage?.reason ??
                "Distinguishing the 2,799-sample DataFrame index from local filesystem availability: 0 image tiles are currently mounted on disk. No synthetic disaster metadata or placeholder satellite imagery is generated."
              }
            />
          </div>

          <Card className="lg:col-span-4">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Database className="h-4 w-4 text-teal-300" />
                Verified DataFrame Schema
              </CardTitle>
              <CardDescription>
                Expected columns for local xBD ingestion
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-md border border-border bg-[#090f1a] px-3 py-2">
                <span className="text-muted-foreground">Indexed Rows</span>
                <span className="font-mono text-foreground">2,799</span>
              </div>
              {(
                summary?.dataframe_columns ?? [
                  "disaster",
                  "pre_image",
                  "post_image",
                  "target",
                ]
              ).map((col) => (
                <div
                  key={col}
                  className="flex items-center justify-between rounded-md border border-border bg-[#090f1a] px-3 py-2"
                >
                  <span className="font-mono text-teal-300">{col}</span>
                  <span className="text-muted-foreground">Required column</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Paginated sample gallery */}
          <Card className="xl:col-span-5">
            <CardHeader className="border-b border-border pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">
                  Samples ({samplesPage.total_filtered})
                </CardTitle>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Prev
                  </Button>
                  <span className="font-mono text-xs text-muted-foreground">
                    {page} / {totalPages}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-3 space-y-2 max-h-[540px] overflow-y-auto">
              {samplesPage.items.map((sample) => {
                const selected = activeSample?.sample_id === sample.sample_id;
                return (
                  <button
                    key={sample.sample_id}
                    type="button"
                    onClick={() => setActiveSample(sample)}
                    className={`w-full rounded-md border p-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? "border-teal-500/40 bg-teal-500/10"
                        : "border-border bg-[#090f1a] hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-foreground">
                        {sample.sample_id}
                      </span>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {sample.width} × {sample.height}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-teal-300">
                      {sample.disaster}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {sample.present_classes.map((cid) => {
                        const spec = DAMAGE_CLASS_PALETTE[cid];
                        return (
                          <span
                            key={cid}
                            className="inline-flex items-center gap-1 rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground"
                          >
                            <span
                              className="h-2 w-2 rounded-xs"
                              style={{ backgroundColor: spec?.color_hex }}
                            />
                            {spec?.name}
                          </span>
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* Sample detail & pre/post comparison */}
          <Card className="xl:col-span-7">
            <CardHeader className="border-b border-border pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    {activeSample
                      ? `${activeSample.sample_id} — ${activeSample.disaster}`
                      : "Select a sample"}
                  </CardTitle>
                  <CardDescription>
                    Pre-disaster vs. Post-disaster satellite pair and
                    ground-truth mask
                  </CardDescription>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={showTargetMask ? "subtle" : "outline"}
                    onClick={() => setShowTargetMask((v) => !v)}
                    disabled={!activeSample}
                  >
                    {showTargetMask ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    <span>Ground Truth</span>
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-8 w-8"
                    onClick={() => setZoom((z) => Math.max(1, z - 0.5))}
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-8 w-8"
                    onClick={() => setZoom((z) => Math.min(4, z + 0.5))}
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-5 space-y-4">
              {activeSample && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <p className="text-xs font-mono text-muted-foreground">
                        Pre-Disaster Image
                      </p>
                      <div className="overflow-hidden rounded-md border border-border bg-[#070b12]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getSampleMediaUrl(activeSample.sample_id, "pre")}
                          alt={`Pre-disaster ${activeSample.sample_id}`}
                          style={{ transform: `scale(${zoom})` }}
                          className="aspect-square w-full object-cover transition-transform"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-xs font-mono text-muted-foreground">
                        Post-Disaster Image{" "}
                        {showTargetMask ? "+ Target Mask" : ""}
                      </p>
                      <div className="relative overflow-hidden rounded-md border border-border bg-[#070b12]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getSampleMediaUrl(activeSample.sample_id, "post")}
                          alt={`Post-disaster ${activeSample.sample_id}`}
                          style={{ transform: `scale(${zoom})` }}
                          className="aspect-square w-full object-cover transition-transform"
                        />
                        {showTargetMask && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={getSampleMediaUrl(
                              activeSample.sample_id,
                              "target"
                            )}
                            alt={`Ground truth ${activeSample.sample_id}`}
                            style={{ transform: `scale(${zoom})` }}
                            className="pointer-events-none absolute inset-0 aspect-square w-full object-cover opacity-45 mix-blend-screen transition-transform"
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-md border border-border bg-[#090f1a] p-3 text-xs sm:grid-cols-4">
                    <div>
                      <span className="text-muted-foreground">Dimensions</span>
                      <p className="font-mono text-foreground">
                        {activeSample.width} × {activeSample.height}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Disaster</span>
                      <p className="font-mono text-teal-300">
                        {activeSample.disaster}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <span className="text-muted-foreground">Post Path</span>
                      <p className="truncate font-mono text-foreground">
                        {activeSample.post_image}
                      </p>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
