import staticDatasetSummary from "@/backend/app/data/artifacts/dataset_summary.json";
import staticClassDistribution from "@/backend/app/data/artifacts/class_distribution.json";
import staticDisasterDistribution from "@/backend/app/data/artifacts/disaster_distribution.json";
import staticModelMetrics from "@/backend/app/data/artifacts/model_metrics.json";
import staticClassMetrics from "@/backend/app/data/artifacts/class_metrics.json";
import staticConfusionMatrix from "@/backend/app/data/artifacts/confusion_matrix.json";
import staticErrorAnalysis from "@/backend/app/data/artifacts/error_analysis.json";
import staticRobustness from "@/backend/app/data/artifacts/robustness.json";
import staticSampleIndex from "@/backend/app/data/artifacts/sample_index.json";

import type {
  AllModelsMetricsResponse,
  ClassDistributionArtifact,
  ClassMetricsArtifact,
  ConfusionMatrixArtifact,
  DatasetSummaryArtifact,
  DisasterDistributionArtifact,
  ErrorAnalysisArtifact,
  HealthResponse,
  MaskStatistics,
  ModelBenchmarkRecord,
  ModelMetricsArtifact,
  RobustnessArtifact,
  RobustnessInferenceResponse,
  SamplesPageResponse,
  SegmentationInferenceResponse,
} from "@/types/research";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:8001";

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    cache: "no-store",
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code: string | undefined;
    try {
      const errBody = await res.json();
      if (typeof errBody?.detail === "string") {
        message = errBody.detail;
      } else if (errBody?.detail?.message) {
        message = errBody.detail.message;
        code = errBody.detail.code;
      }
    } catch {
      // keep fallback message
    }
    throw new ApiError(message, res.status, code);
  }
  return (await res.json()) as T;
}

export async function getHealth(): Promise<HealthResponse | null> {
  try {
    return await fetchJson<HealthResponse>("/api/health");
  } catch {
    return null;
  }
}

export async function getDatasetSummary(): Promise<{
  summary: DatasetSummaryArtifact;
  class_distribution: ClassDistributionArtifact;
  source: "api" | "artifact-fallback";
}> {
  try {
    const data = await fetchJson<{
      summary: DatasetSummaryArtifact;
      class_distribution: ClassDistributionArtifact;
    }>("/api/dataset/summary");
    return { ...data, source: "api" };
  } catch {
    return {
      summary: staticDatasetSummary as DatasetSummaryArtifact,
      class_distribution: staticClassDistribution as ClassDistributionArtifact,
      source: "artifact-fallback",
    };
  }
}

export async function getDisasterDistribution(): Promise<
  DisasterDistributionArtifact & { source: "api" | "artifact-fallback" }
> {
  try {
    const data = await fetchJson<DisasterDistributionArtifact>(
      "/api/dataset/disasters"
    );
    return { ...data, source: "api" };
  } catch {
    return {
      ...(staticDisasterDistribution as DisasterDistributionArtifact),
      source: "artifact-fallback",
    };
  }
}

export async function getDatasetSamples(params: {
  search?: string;
  disaster?: string;
  damage_class?: number | null;
  page?: number;
  page_size?: number;
}): Promise<SamplesPageResponse & { source: "api" | "artifact-fallback" }> {
  const qs = new URLSearchParams();
  if (params.search) qs.set("search", params.search);
  if (params.disaster && params.disaster !== "all")
    qs.set("disaster", params.disaster);
  if (params.damage_class !== null && params.damage_class !== undefined) {
    qs.set("damage_class", String(params.damage_class));
  }
  qs.set("page", String(params.page ?? 1));
  qs.set("page_size", String(params.page_size ?? 12));

  try {
    const data = await fetchJson<SamplesPageResponse>(
      `/api/dataset/samples?${qs.toString()}`
    );
    return { ...data, source: "api" };
  } catch {
    const idx = staticSampleIndex as unknown as {
      available: boolean;
      dataframe_sample_count: number;
      local_samples_count: number;
      samples: SamplesPageResponse["items"];
      provenance: SamplesPageResponse["provenance"];
    };
    return {
      provenance: idx.provenance,
      available: idx.available,
      dataframe_sample_count: idx.dataframe_sample_count,
      local_samples_count: idx.local_samples_count,
      total_filtered: 0,
      page: params.page ?? 1,
      page_size: params.page_size ?? 12,
      items: [],
      reason:
        "FastAPI backend is offline and no local xBD samples are mounted in static artifacts.",
      source: "artifact-fallback",
    };
  }
}

export async function getAllModelsMetrics(): Promise<
  AllModelsMetricsResponse & { source: "api" | "artifact-fallback" }
> {
  try {
    const data = await fetchJson<AllModelsMetricsResponse>(
      "/api/models/metrics"
    );
    return { ...data, source: "api" };
  } catch {
    return {
      model_metrics: staticModelMetrics as ModelMetricsArtifact,
      class_metrics: staticClassMetrics as ClassMetricsArtifact,
      confusion_matrix: staticConfusionMatrix as ConfusionMatrixArtifact,
      error_analysis: staticErrorAnalysis as ErrorAnalysisArtifact,
      robustness: staticRobustness as RobustnessArtifact,
      source: "artifact-fallback",
    };
  }
}

export async function getModelsRegistry(): Promise<{
  models: ModelBenchmarkRecord[];
  is_preliminary: boolean;
  source: "api" | "artifact-fallback";
}> {
  try {
    const data = await fetchJson<{
      models: ModelBenchmarkRecord[];
      is_preliminary: boolean;
    }>("/api/models");
    return { ...data, source: "api" };
  } catch {
    const fallback = staticModelMetrics as ModelMetricsArtifact;
    return {
      models: fallback.models.map((m) => ({
        ...m,
        checkpoint_available: false,
        checkpoint_verified: false,
        inference_ready: false,
        registry_status:
          m.id === "unet-resnet"
            ? "Backend Offline (Check API)"
            : "Benchmark Metadata Only",
      })),
      is_preliminary: fallback.is_preliminary,
      source: "artifact-fallback",
    };
  }
}

export async function runSegmentation(
  file: File,
  modelId: string = "unet-resnet"
): Promise<SegmentationInferenceResponse> {
  const form = new FormData();
  form.append("file", file);
  form.append("model_id", modelId);
  return fetchJson<SegmentationInferenceResponse>("/api/inference/segment", {
    method: "POST",
    body: form,
  });
}

export async function runRobustnessPerturbations(
  file: File
): Promise<RobustnessInferenceResponse> {
  const form = new FormData();
  form.append("file", file);
  return fetchJson<RobustnessInferenceResponse>(
    "/api/inference/robustness",
    {
      method: "POST",
      body: form,
    }
  );
}

export async function analyzeMaskStatistics(file: File): Promise<{
  filename: string | null;
  measurement_note: string;
  statistics: MaskStatistics;
}> {
  const form = new FormData();
  form.append("file", file);
  return fetchJson("/api/analysis/class-statistics", {
    method: "POST",
    body: form,
  });
}

export async function exportResearchReport(body: {
  title: string;
  notes: string;
  format: "json" | "csv";
  inference_analysis?: MaskStatistics | null;
}): Promise<Blob> {
  const res = await fetch(`${API_BASE_URL}/api/reports/export`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new ApiError(`Report export failed (${res.status})`, res.status);
  }
  return res.blob();
}

export function getSampleMediaUrl(
  sampleId: string,
  kind: "pre" | "post" | "target"
): string {
  return `${API_BASE_URL}/api/dataset/media/${encodeURIComponent(sampleId)}/${kind}`;
}
