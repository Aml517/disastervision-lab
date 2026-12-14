"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Info,
  Loader2,
  RotateCcw,
  Scan,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ApiError, runSegmentation } from "@/lib/api";
import { DAMAGE_CLASS_PALETTE, DAMAGE_CLASS_RGB } from "@/lib/constants";
import { useResearchSession } from "@/lib/report-context";
import type { SegmentationInferenceResponse } from "@/types/research";
import { ClassPixelDistributionChart } from "@/components/charts/research-charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type ViewMode = "overlay" | "mask" | "original";

export function DamageWorkbench() {
  const { setLatestResult } = useResearchSession();

  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [selectedModel, setSelectedModel] = React.useState<string>("unet-resnet");
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [result, setResult] =
    React.useState<SegmentationInferenceResponse | null>(null);

  // Interactive viewer state
  const [viewMode, setViewMode] = React.useState<ViewMode>("overlay");
  const [opacity, setOpacity] = React.useState<number>(0.65);
  const [visibleClasses, setVisibleClasses] = React.useState<
    Record<number, boolean>
  >({
    0: false, // Background hidden by default in overlay for clarity; toggleable
    1: true,
    2: true,
    3: true,
    4: true,
  });
  const [zoom, setZoom] = React.useState<number>(3);
  const [pan, setPan] = React.useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [dragging, setDragging] = React.useState(false);
  const dragOrigin = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const baseImageRef = React.useRef<HTMLImageElement | null>(null);

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Unsupported file type. Upload a PNG, JPEG, or TIFF image.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setErrorMsg(null);
    setResult(null);
  };

  const handleRunInference = async () => {
    if (!selectedFile) {
      setErrorMsg("Select a post-disaster satellite image before running inference.");
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const response = await runSegmentation(selectedFile, selectedModel);
      setResult(response);
      setLatestResult(response, selectedFile.name);
      setPan({ x: 0, y: 0 });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          "Could not reach the FastAPI inference server. Verify it is running at NEXT_PUBLIC_API_URL."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // Render interactive composite canvas whenever viewMode, opacity, visibleClasses, or result changes
  const drawCompositeCanvas = React.useCallback(
    (targetCanvas: HTMLCanvasElement | null, mode: ViewMode) => {
      if (!targetCanvas || !result) return;
      const size = result.model_input_dimensions.width;
      targetCanvas.width = size;
      targetCanvas.height = size;
      const ctx = targetCanvas.getContext("2d");
      if (!ctx) return;

      const drawMaskLayer = () => {
        const imgData = ctx.createImageData(size, size);
        const data = imgData.data;
        const matrix = result.mask_matrix;

        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const cls = matrix[y]?.[x] ?? 0;
            const offset = (y * size + x) * 4;
            if (!visibleClasses[cls]) {
              data[offset + 3] = 0;
              continue;
            }
            const [r, g, b] = DAMAGE_CLASS_RGB[cls] ?? [71, 85, 105];
            data[offset] = r;
            data[offset + 1] = g;
            data[offset + 2] = b;
            data[offset + 3] =
              mode === "mask" ? 255 : Math.round(opacity * 255);
          }
        }

        const offscreen = document.createElement("canvas");
        offscreen.width = size;
        offscreen.height = size;
        const offCtx = offscreen.getContext("2d");
        if (offCtx) {
          offCtx.putImageData(imgData, 0, 0);
          ctx.drawImage(offscreen, 0, 0);
        }
      };

      ctx.clearRect(0, 0, size, size);
      if (mode === "mask") {
        ctx.fillStyle = "#080d16";
        ctx.fillRect(0, 0, size, size);
        drawMaskLayer();
        return;
      }

      if (baseImageRef.current && baseImageRef.current.complete) {
        ctx.drawImage(baseImageRef.current, 0, 0, size, size);
        if (mode === "overlay") {
          drawMaskLayer();
        }
      }
    },
    [result, opacity, visibleClasses]
  );

  React.useEffect(() => {
    if (!result) return;
    const img = new Image();
    img.onload = () => {
      baseImageRef.current = img;
      drawCompositeCanvas(canvasRef.current, viewMode);
    };
    img.src = `data:image/png;base64,${result.input_png_b64}`;
  }, [result, drawCompositeCanvas, viewMode]);

  React.useEffect(() => {
    drawCompositeCanvas(canvasRef.current, viewMode);
  }, [drawCompositeCanvas, viewMode, opacity, visibleClasses]);

  const toggleClass = (id: number) => {
    setVisibleClasses((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetView = () => {
    setZoom(3);
    setPan({ x: 0, y: 0 });
    setOpacity(0.65);
    setViewMode("overlay");
  };

  const downloadCanvasPng = (mode: "mask" | "overlay") => {
    if (!result) return;
    const temp = document.createElement("canvas");
    drawCompositeCanvas(temp, mode);
    const link = document.createElement("a");
    link.download = `disastervision_${mode}.png`;
    link.href = temp.toDataURL("image/png");
    link.click();
  };

  const exportCsv = () => {
    if (!result) return;
    const rows = [
      ["class_id", "class_name", "pixel_count", "pixel_percentage"],
      ...result.statistics.classes.map((c) => [
        String(c.id),
        c.name,
        String(c.pixel_count),
        String(c.pixel_percentage),
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "disastervision_pixel_statistics.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Model input contract notice */}
      <aside className="rounded-lg border border-cyan-500/30 bg-cyan-950/15 px-4 py-3 text-xs sm:text-sm">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
          <div className="space-y-1">
            <p className="font-medium text-cyan-200">
              Single Post-Disaster Input Contract
            </p>
            <p className="text-cyan-100/80">
              The selected <strong>U-Net (ResNet encoder)</strong> accepts{" "}
              <strong>only a single post-disaster RGB image</strong> (resized to{" "}
              <span className="font-mono">128 × 128</span>, scaled to{" "}
              <span className="font-mono">0–1</span> without ImageNet
              normalization). It does not accept pre/post pairs or perform
              bi-temporal change detection.
            </p>
          </div>
        </div>
      </aside>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left control column */}
        <Card className="xl:col-span-4">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Scan className="h-4 w-4 text-teal-300" />
              Inference Input & Controls
            </CardTitle>
            <CardDescription>
              Upload a post-disaster satellite image and configure segmentation
              display
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5 space-y-5">
            {/* File upload */}
            <div className="space-y-2">
              <label
                htmlFor="workbench-upload"
                className="block text-xs font-medium uppercase tracking-wider text-muted-foreground"
              >
                Post-Disaster RGB Satellite Image
              </label>
              <label
                htmlFor="workbench-upload"
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border bg-[#090f1a] p-5 text-center transition-colors hover:border-teal-500/50 hover:bg-muted/30"
              >
                <Upload className="h-5 w-5 text-teal-300" />
                <span className="text-xs font-medium text-foreground">
                  {selectedFile ? selectedFile.name : "Choose PNG, JPEG, or TIFF tile"}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Resized server-side to 128 × 128 RGB (max 20 MB)
                </span>
                <input
                  id="workbench-upload"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) =>
                    handleFileChange(e.target.files?.[0] ?? null)
                  }
                />
              </label>
            </div>

            {/* Model selector */}
            <div className="space-y-1.5">
              <label
                htmlFor="model-select"
                className="block text-xs font-medium uppercase tracking-wider text-muted-foreground"
              >
                Segmentation Model
              </label>
              <select
                id="model-select"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-[#090f1a] px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="unet-resnet">
                  U-Net (ResNet encoder · quick_unet.pth · 24.4M params)
                </option>
                <option value="deeplabv3plus" disabled>
                  DeepLabV3+ (Benchmark only · no checkpoint)
                </option>
                <option value="segformer-b0" disabled>
                  SegFormer-B0 (Benchmark only · no checkpoint)
                </option>
                <option value="siamese-unet" disabled>
                  Siamese U-Net (Pre/post · not mounted)
                </option>
              </select>
            </div>

            <Button
              type="button"
              onClick={handleRunInference}
              disabled={!selectedFile || loading}
              className="w-full"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Running PyTorch Inference…</span>
                </>
              ) : (
                <>
                  <Scan className="h-4 w-4" />
                  <span>Run Segmentation Inference</span>
                </>
              )}
            </Button>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-md border border-red-500/35 bg-red-950/25 p-3 text-xs text-red-200 flex items-start gap-2"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Class visibility toggles */}
            <div className="space-y-2 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Class Visibility Legend
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Click to toggle
                </span>
              </div>
              <div className="space-y-1.5">
                {DAMAGE_CLASS_PALETTE.map((cls) => {
                  const active = visibleClasses[cls.id];
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => toggleClass(cls.id)}
                      className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                        active
                          ? "border-border bg-muted/40 text-foreground"
                          : "border-transparent bg-transparent text-muted-foreground/60 hover:bg-muted/20"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: cls.color_hex }}
                        />
                        <span className="font-mono text-[11px] text-muted-foreground">
                          [{cls.id}]
                        </span>
                        <span>{cls.name}</span>
                      </span>
                      {active ? (
                        <Eye className="h-3.5 w-3.5 text-teal-300" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right inspection viewport */}
        <Card className="xl:col-span-8 flex flex-col">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Segmentation Inspection Viewport
                </CardTitle>
                <CardDescription>
                  Switch between Original, Predicted Mask, and Overlay layers
                </CardDescription>
              </div>
              {result && (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default" className="font-mono">
                    {result.inference_time_ms} ms
                  </Badge>
                  <Badge variant="cyan" className="font-mono">
                    [{result.output_shape.join(", ")}]
                  </Badge>
                </div>
              )}
            </div>
          </CardHeader>

          <CardContent className="pt-5 space-y-4 flex-1">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-[#090f1a] p-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(["original", "mask", "overlay"] as const).map((mode) => (
                  <Button
                    key={mode}
                    type="button"
                    size="sm"
                    variant={viewMode === mode ? "subtle" : "ghost"}
                    onClick={() => setViewMode(mode)}
                    disabled={!result}
                    className="h-7 px-2.5 text-xs capitalize"
                  >
                    {mode}
                  </Button>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Opacity</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(opacity * 100)}
                    disabled={!result || viewMode !== "overlay"}
                    onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                    className="w-24 accent-teal-400"
                  />
                  <span className="font-mono w-9 text-right text-foreground">
                    {Math.round(opacity * 100)}%
                  </span>
                </label>

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-7 w-7"
                    onClick={() => setZoom((z) => Math.max(1, z - 0.5))}
                    disabled={!result}
                    aria-label="Zoom out"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </Button>
                  <span className="font-mono text-xs w-10 text-center text-muted-foreground">
                    {zoom.toFixed(1)}×
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-7 w-7"
                    onClick={() => setZoom((z) => Math.min(6, z + 0.5))}
                    disabled={!result}
                    aria-label="Zoom in"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-7 w-7"
                    onClick={resetView}
                    disabled={!result}
                    aria-label="Reset view"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Canvas area */}
            <div
              className="relative flex h-[380px] items-center justify-center overflow-hidden rounded-md border border-border bg-[#070b12] geospatial-grid-bg select-none"
              onMouseDown={(e) => {
                if (!result) return;
                setDragging(true);
                dragOrigin.current = {
                  x: e.clientX - pan.x,
                  y: e.clientY - pan.y,
                };
              }}
              onMouseMove={(e) => {
                if (!dragging) return;
                setPan({
                  x: e.clientX - dragOrigin.current.x,
                  y: e.clientY - dragOrigin.current.y,
                });
              }}
              onMouseUp={() => setDragging(false)}
              onMouseLeave={() => setDragging(false)}
            >
              {result ? (
                <canvas
                  ref={canvasRef}
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    imageRendering: "pixelated",
                    cursor: dragging ? "grabbing" : "grab",
                  }}
                  className="border border-teal-500/30 shadow-md"
                />
              ) : previewUrl ? (
                <div className="flex flex-col items-center gap-3 p-4 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Uploaded post-disaster preview"
                    className="max-h-64 rounded-md border border-border object-contain"
                  />
                  <p className="text-xs text-muted-foreground">
                    Preview loaded. Click{" "}
                    <strong className="text-foreground">
                      Run Segmentation Inference
                    </strong>{" "}
                    to execute the PyTorch U-Net model.
                  </p>
                </div>
              ) : (
                <div className="max-w-sm p-6 text-center space-y-2">
                  <Scan className="mx-auto h-8 w-8 text-teal-400/70" />
                  <p className="text-sm font-medium text-foreground">
                    No post-disaster tile loaded
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Upload a satellite image on the left to inspect its 128 × 128
                    5-class segmentation mask and class pixel breakdown.
                  </p>
                </div>
              )}
            </div>

            {/* Export bar */}
            {result && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => downloadCanvasPng("mask")}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Mask PNG</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => downloadCanvasPng("overlay")}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Overlay PNG</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={exportCsv}
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span>Pixel Stats CSV</span>
                  </Button>
                </div>

                <Button asChild size="sm" variant="subtle">
                  <Link href="/reports">
                    <FileText className="h-3.5 w-3.5" />
                    <span>Open in Research Reports</span>
                  </Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Predicted pixel statistics */}
      {result && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Predicted Class Pixel Breakdown
              </CardTitle>
              <CardDescription>
                {result.statistics.total_pixels.toLocaleString()} evaluated
                pixels ({result.model_input_dimensions.width} ×{" "}
                {result.model_input_dimensions.height}) · Original upload:{" "}
                {result.original_dimensions.width} ×{" "}
                {result.original_dimensions.height}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="divide-y divide-border rounded-md border border-border bg-[#090f1a]">
                {result.statistics.classes.map((cls) => (
                  <div
                    key={cls.id}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 rounded-xs"
                        style={{ backgroundColor: cls.color_hex }}
                      />
                      <span className="font-mono text-muted-foreground">
                        [{cls.id}]
                      </span>
                      <span className="font-medium text-foreground">
                        {cls.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 font-mono">
                      <span className="text-muted-foreground">
                        {cls.pixel_count.toLocaleString()} px
                      </span>
                      <span className="w-16 text-right text-teal-300">
                        {cls.pixel_percentage.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {result.disclaimer}
              </p>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Predicted Class Distribution (%)
              </CardTitle>
              <CardDescription>
                Image pixel ratio across all five segmentation classes (not
                geographic area)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ClassPixelDistributionChart
                classes={result.statistics.classes}
              />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
