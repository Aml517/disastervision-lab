import {
  AlertTriangle,
  BarChart3,
  Cpu,
  Database,
  FileText,
  Gauge,
  Layers,
  LayoutDashboard,
  Scan,
  ShieldCheck,
} from "lucide-react";
import type { NavItem } from "@/types/research";

interface NavIconProps {
  name: NavItem["iconName"];
  className?: string;
}

export function NavIcon({ name, className }: NavIconProps) {
  switch (name) {
    case "layout-dashboard":
      return <LayoutDashboard className={className} />;
    case "database":
      return <Database className={className} />;
    case "bar-chart-3":
      return <BarChart3 className={className} />;
    case "scan":
      return <Scan className={className} />;
    case "gauge":
      return <Gauge className={className} />;
    case "layers":
      return <Layers className={className} />;
    case "alert-triangle":
      return <AlertTriangle className={className} />;
    case "shield-check":
      return <ShieldCheck className={className} />;
    case "file-text":
      return <FileText className={className} />;
    case "cpu":
      return <Cpu className={className} />;
  }
}
