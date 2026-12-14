"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Satellite, X } from "lucide-react";
import { NAV_SECTIONS, NAVIGATION_ITEMS } from "@/lib/navigation";
import { PRODUCT_IDENTITY } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { NavIcon } from "@/components/layout/nav-icon";

interface SidebarContentProps {
  onNavigate?: () => void;
}

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/models") {
    return pathname === "/models";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarContent({ onNavigate }: SidebarContentProps) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-[#0a101b] text-foreground">
      <div className="flex h-16 shrink-0 items-center gap-3 px-4 border-b border-border">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-teal-500/30 bg-teal-500/10 text-teal-300">
          <Satellite className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight text-foreground">
            {PRODUCT_IDENTITY.name}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            Satellite Damage Research
          </p>
        </div>
      </div>

      <nav
        aria-label="Primary research navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        {NAV_SECTIONS.map((section) => {
          const items = NAVIGATION_ITEMS.filter(
            (item) => item.section === section.key
          );

          return (
            <div key={section.key} className="space-y-1">
              <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">
                {section.label}
              </p>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const isActive = isRouteActive(pathname, item.href);

                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "group flex items-center gap-2.5 rounded-md border px-2.5 py-2 text-sm transition-colors",
                          isActive
                            ? "border-teal-500/30 bg-teal-500/10 text-teal-200 font-medium"
                            : "border-transparent text-muted-foreground hover:border-border hover:bg-muted/60 hover:text-foreground"
                        )}
                      >
                        <NavIcon
                          name={item.iconName}
                          className={cn(
                            "h-4 w-4 shrink-0 transition-colors",
                            isActive
                              ? "text-teal-300"
                              : "text-muted-foreground group-hover:text-foreground"
                          )}
                        />
                        <span className="truncate">{item.title}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 p-3">
        <Separator className="mb-3" />
        <div className="rounded-md border border-border bg-card/70 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Baseline Spec
            </span>
            <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
              xBD / xView2
            </Badge>
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>DataFrame</span>
              <span className="font-mono text-foreground">2,799 samples</span>
            </div>
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Model</span>
              <span className="font-mono text-teal-300">U-Net (ResNet)</span>
            </div>
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Input</span>
              <span className="font-mono text-foreground">128 × 128 RGB</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-border print:hidden">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onClose}
          />
          <div className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-border shadow-xl">
            <div className="absolute right-2.5 top-3.5 z-10">
              <Button
                variant="ghost"
                size="icon"
                onClick={onClose}
                aria-label="Close navigation menu"
                className="h-8 w-8"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <SidebarContent onNavigate={onClose} />
          </div>
        </div>
      )}
    </>
  );
}
