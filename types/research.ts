export type RouteId =
  | "overview"
  | "dataset"
  | "statistics"
  | "workbench"
  | "models"
  | "class-analysis"
  | "errors"
  | "robustness"
  | "reports"
  | "registry";

export interface NavItem {
  id: RouteId;
  title: string;
  href: string;
  shortDescription: string;
  section: "research" | "evaluation" | "governance";
  iconName:
    | "layout-dashboard"
    | "database"
    | "bar-chart-3"
    | "scan"
    | "gauge"
    | "layers"
    | "alert-triangle"
    | "shield-check"
    | "file-text"
    | "cpu";
}

export interface ProvenanceMetadata {
  dataset_name: string;
  dataset_split: string;
  evaluated_samples: number | null;
  image_resolution: string;
  model_checkpoint: string;
  experiment_id: string;
  generated_at: string;
  data_source_status: string;
  metric_definitions: Record<string, string>;
}

export interface DamageClassSpec {
  id: number;
  name: string;
  color_hex: string;
  description: string;
}

export interface DatasetSummaryArtifact {
  provenance: ProvenanceMetadata;
  dataset: string;
  dataframe_sample_count: number;
  dataframe_columns: string[];
  local_samples_available: number;
  missing_or_invalid_samples: number | null;
  missing_sample_details?: { sample_id: string; disaster: string; reason: string }[];
  observed_image_dimensions?: Record<string, number>;
  original_image_resolution: string;
  model_input_resolution: string;
  classes: DamageClassSpec[];
  notes: string;
}

export interface ClassDistributionEntry {
  id: number;
  name: string;
  color_hex: string;
  pixel_count: number | null;
  pixel_percentage: number | null;
  sample_occurrence_count: number | null;
}

export interface ClassDistributionArtifact {
  provenance: ProvenanceMetadata;
  available: boolean;
  reason?: string;
  total_pixels: number | null;
  background_pixel_pct: number | null;
  damage_pixel_pct: number | null;
  classes: ClassDistributionEntry[];
}

export interface DisasterDistributionArtifact {
  provenance: ProvenanceMetadata;
  available: boolean;
  reason?: string;
  disasters: { disaster: string; sample_count: number }[];
}

export interface SampleRecord {
  sample_id: string;
  index: number;
  disaster: string;
  pre_image: string;
  post_image: string;
  target: string;
  width: number;
  height: number;
  present_classes: number[];
  class_pixel_counts: Record<string, number>;
  error_rate?: number;
}

export interface SamplesPageResponse {
  provenance?: ProvenanceMetadata;
  available: boolean;
  dataframe_sample_count: number;
  local_samples_count: number;
  total_filtered: number;
  page: number;
  page_size: number;
  items: SampleRecord[];
  reason?: string;
}

export interface ModelBenchmarkRecord {
  id: string;
  name: string;
  display_name: string;
  encoder: string;
  architecture_family: string;
  parameters: number | null;
  input_spec: string;
  output_spec: string;
  supports_pre_post_pair: boolean;
  checkpoint_filename: string | null;
  overall_miou: number;
  damage_miou: number;
  mean_dice: number;
  pixel_accuracy: number | null;
  inference_time_ms: number | null;
  evaluation_condition: string;
  limitations: string[];
  checkpoint_available?: boolean;
  checkpoint_verified?: boolean;
  inference_ready?: boolean;
  registry_status?: string;
  runtime_status_message?: string;
}

export interface ModelMetricsArtifact {
  provenance: ProvenanceMetadata;
  is_preliminary: boolean;
  always_background_baseline_accuracy: number;
  accuracy_paradox_note: string;
  models: ModelBenchmarkRecord[];
}

export interface ClassMetricEntry {
  id: number;
  name: string;
  color_hex: string;
  iou: number | null;
  dice: number | null;
  precision: number | null;
  recall: number | null;
  pixel_frequency: number | null;
}

export interface ClassMetricsArtifact {
  provenance: ProvenanceMetadata;
  available: boolean;
  reason?: string;
  overall_miou?: number;
  damage_miou?: number;
  mean_dice?: number;
  pixel_accuracy?: number;
  classes: ClassMetricEntry[];
}

export interface ConfusionMatrixArtifact {
  provenance: ProvenanceMetadata;
  available: boolean;
  reason?: string;
  labels: string[];
  matrix: number[][];
}

export interface ErrorAnalysisArtifact {
  provenance: ProvenanceMetadata;
  available: boolean;
  reason?: string;
  false_positive_by_class: {
    id: number;
    name: string;
    false_positive_pixels: number;
  }[];
  false_negative_by_class: {
    id: number;
    name: string;
    false_negative_pixels: number;
  }[];
  difficult_samples: {
    sample_id: string;
    disaster: string;
    error_rate: number;
    mismatched_pixels: number;
    dominant_ground_truth_class: number;
  }[];
}

export interface RobustnessArtifact {
  provenance: ProvenanceMetadata;
  available: boolean;
  reason?: string;
  experiments: unknown[];
}

export interface AllModelsMetricsResponse {
  model_metrics: ModelMetricsArtifact;
  class_metrics: ClassMetricsArtifact;
  confusion_matrix: ConfusionMatrixArtifact;
  error_analysis: ErrorAnalysisArtifact;
  robustness: RobustnessArtifact;
}

export interface MaskClassStat {
  id: number;
  name: string;
  color_hex: string;
  pixel_count: number;
  pixel_percentage: number;
}

export interface MaskStatistics {
  width: number;
  height: number;
  total_pixels: number;
  background_pixel_pct: number;
  damage_pixel_pct: number;
  classes: MaskClassStat[];
  present_class_ids: number[];
}

export interface SegmentationInferenceResponse {
  model_id: string;
  model_name: string;
  checkpoint: string;
  inference_time_ms: number;
  original_dimensions: { width: number; height: number };
  model_input_dimensions: { width: number; height: number };
  preprocessing: {
    color_space: string;
    resize: string;
    normalization: string;
    paired_pre_post: boolean;
  };
  output_shape: number[];
  mask_matrix: number[][];
  input_png_b64: string;
  mask_png_b64: string;
  overlay_png_b64: string;
  statistics: MaskStatistics;
  disclaimer: string;
}

export interface PerturbationResult {
  id: string;
  label: string;
  pixel_agreement_with_baseline_pct: number;
  damage_pixel_pct: number;
  damage_pct_delta: number;
  inference_time_ms: number;
  overlay_png_b64: string;
  classes: MaskClassStat[];
}

export interface RobustnessInferenceResponse {
  model_id: string;
  checkpoint: string;
  measurement_scope: string;
  baseline: {
    inference_time_ms: number;
    damage_pixel_pct: number;
    classes: MaskClassStat[];
  };
  perturbations: PerturbationResult[];
}

export interface HealthResponse {
  status: string;
  service: string;
  pytorch_version: string;
  device: string;
  checkpoint: {
    path_name: string;
    available: boolean;
    verified: boolean;
    inference_ready: boolean;
    message: string;
  };
  dataset: {
    dataset_dir_configured: boolean;
    dataframe_configured: boolean;
    artifacts_dir_exists: boolean;
  };
}
