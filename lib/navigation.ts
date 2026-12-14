import type { NavItem } from "@/types/research";

export const NAVIGATION_ITEMS: NavItem[] = [
  {
    id: "overview",
    title: "Research Overview",
    href: "/",
    shortDescription: "Dataset summary, architectures & accuracy paradox",
    section: "research",
    iconName: "layout-dashboard",
  },
  {
    id: "dataset",
    title: "Dataset Explorer",
    href: "/dataset",
    shortDescription: "xBD pre/post imagery & ground-truth masks",
    section: "research",
    iconName: "database",
  },
  {
    id: "statistics",
    title: "Dataset Statistics",
    href: "/statistics",
    shortDescription: "Class imbalance, disaster breakdown & mask analyzer",
    section: "research",
    iconName: "bar-chart-3",
  },
  {
    id: "workbench",
    title: "Damage Workbench",
    href: "/workbench",
    shortDescription: "Post-disaster segmentation inference & overlays",
    section: "evaluation",
    iconName: "scan",
  },
  {
    id: "models",
    title: "Model Evaluation",
    href: "/models",
    shortDescription: "U-Net, DeepLabV3+, SegFormer-B0 & Siamese U-Net",
    section: "evaluation",
    iconName: "gauge",
  },
  {
    id: "class-analysis",
    title: "Class Performance",
    href: "/class-analysis",
    shortDescription: "IoU, Dice, precision, recall & confusion matrix",
    section: "evaluation",
    iconName: "layers",
  },
  {
    id: "errors",
    title: "Error Analysis",
    href: "/errors",
    shortDescription: "FP/FN pixel errors & rare-class failure modes",
    section: "evaluation",
    iconName: "alert-triangle",
  },
  {
    id: "robustness",
    title: "Model Robustness",
    href: "/robustness",
    shortDescription: "Perturbation sensitivity & inference timing",
    section: "evaluation",
    iconName: "shield-check",
  },
  {
    id: "reports",
    title: "Research Reports",
    href: "/reports",
    shortDescription: "Export CSV, JSON & printable research reports",
    section: "governance",
    iconName: "file-text",
  },
  {
    id: "registry",
    title: "Model Registry",
    href: "/models/registry",
    shortDescription: "Checkpoint readiness, contracts & limitations",
    section: "governance",
    iconName: "cpu",
  },
];

export const NAV_SECTIONS: {
  key: NavItem["section"];
  label: string;
}[] = [
  { key: "research", label: "Research & Data" },
  { key: "evaluation", label: "Segmentation & Analysis" },
  { key: "governance", label: "Reporting & Registry" },
];
