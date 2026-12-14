import type { DamageClassSpec } from "@/types/research";

export const PRODUCT_IDENTITY = {
  name: "DisasterVision Lab",
  tagline: "Satellite Damage Segmentation & Research Workspace",
  purpose:
    "A scientific geospatial research workspace for exploring xBD / xView2 disaster satellite imagery, running post-disaster semantic segmentation models, evaluating multi-architecture benchmarks, and auditing class-level errors.",
  disclaimerTitle: "Experimental Research Platform Disclaimer",
  disclaimerBody:
    "DisasterVision Lab is an experimental research workspace, not a certified operational disaster-response system. Current models—including the 24,436,949-parameter U-Net (ResNet encoder) baseline—are research prototypes and must not be used for emergency triage or field decisions.",
} as const;

export const DAMAGE_CLASS_PALETTE: DamageClassSpec[] = [
  {
    id: 0,
    name: "Background",
    color_hex: "#475569",
    description:
      "Non-building terrain, roads, vegetation, and unmasked background pixels.",
  },
  {
    id: 1,
    name: "No Damage",
    color_hex: "#14b8a6",
    description:
      "Intact building footprints with no observable structural degradation.",
  },
  {
    id: 2,
    name: "Minor Damage",
    color_hex: "#06b6d4",
    description:
      "Structures showing localized roof or exterior surface damage.",
  },
  {
    id: 3,
    name: "Major Damage",
    color_hex: "#f59e0b",
    description:
      "Buildings exhibiting partial collapse or severe structural compromise.",
  },
  {
    id: 4,
    name: "Destroyed",
    color_hex: "#ef4444",
    description: "Completely collapsed or obliterated building footprints.",
  },
];

export const DAMAGE_CLASS_RGB: Record<number, [number, number, number]> = {
  0: [71, 85, 105],
  1: [20, 184, 166],
  2: [6, 182, 212],
  3: [245, 158, 11],
  4: [239, 68, 68],
};

export const EXPERIMENTAL_LIMITATIONS: string[] = [
  "Experimental research model only — not validated for operational disaster response or emergency triage.",
  "Selected U-Net (ResNet encoder) accepts a single post-disaster RGB image resized to 128 × 128 from 1024 × 1024 tiles (0–1 scaling, no ImageNet normalization).",
  "U-Net does not compare pre-disaster and post-disaster image pairs directly.",
  "Overall pixel accuracy (94.4% vs 97.3% always-background baseline) is misleading due to severe background dominance.",
  "Preliminary multi-architecture results (U-Net, DeepLabV3+, SegFormer-B0, Siamese U-Net) come from quick experiments rather than a controlled final benchmark.",
];
