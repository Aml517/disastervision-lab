"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Activity, FlaskConical, Menu } from "lucide-react";
import { getHealth } from "@/lib/api";
import { PRODUCT_IDENTITY } from "@/lib/constants";
import { NAVIGATION_ITEMS } from "@/lib/navigation";
import type { HealthResponse } from "@/types/research";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface TopBarProps {
  onOpenMenu: () => void;
}

export function TopBar({ onOpenMenu }: TopBarProps) {
  const pathname = usePathname();
  const [health, setHealth] = React.useState<HealthResponse | null | undefined>(
    undefined
  );

  React.useEffect(() => {
    let active = true;
    getHealth().then((res) => {
      if (active) setHealth(res);
    });
    return () => {
      active = false;
    };
  }, []);

  const activeRoute =
    NAVIGATION_ITEMS.find((item) =>
      item.href === "/"
        ? pathname === "/"
        : item.href === "/models"
          ? pathname === "/models"
          : pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) ?? NAVIGATION_ITEMS[0];

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-[#080d16]/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 print:hidden">
      <div className="flex items-center gap-3 min-w-0">
        <Button
          variant="outline"
          size="icon"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="lg:hidden shrink-0"
        >
          <Menu className="h-4 w-4" />
        </Button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="hidden sm:inline font-medium text-teal-300/90">
              {PRODUCT_IDENTITY.name}
            </span>
            <span className="hidden sm:inline text-border">/</span>
            <span className="truncate font-medium text-foreground">
              {activeRoute.title}
            </span>
          </div>
          <p className="hidden md:block truncate text-xs text-muted-foreground">
            {activeRoute.shortDescription}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {health === undefined ? (
          <Badge variant="outline" className="hidden sm:inline-flex font-mono">
            <Activity className="h-3 w-3" />
            <span>Checking API…</span>
          </Badge>
        ) : health ? (
          <Badge
            variant={health.checkpoint.inference_ready ? "default" : "cyan"}
            className="hidden sm:inline-flex font-mono"
            title={health.checkpoint.message}
          >
            <Activity className="h-3 w-3" />
            <span>
              {health.checkpoint.inference_ready
                ? "API Ready · U-Net Loaded"
                : "API Online · Checkpoint Unmounted"}
            </span>
          </Badge>
        ) : (
          <Badge variant="outline" className="hidden sm:inline-flex font-mono">
            <Activity className="h-3 w-3" />
            <span>Static Artifacts Mode</span>
          </Badge>
        )}

        <Badge variant="warning">
          <FlaskConical className="h-3 w-3" />
          <span>Research Prototype</span>
        </Badge>
      </div>
    </header>
  );
}
