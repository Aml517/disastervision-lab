import { ShieldAlert } from "lucide-react";
import { PRODUCT_IDENTITY } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";

export function ExperimentalDisclaimer() {
  return (
    <aside
      aria-label="Experimental model disclaimer"
      className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-4 py-3.5 sm:px-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-300">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-amber-200">
                {PRODUCT_IDENTITY.disclaimerTitle}
              </h2>
              <Badge variant="warning" className="text-[11px]">
                Not Operational
              </Badge>
            </div>
            <p className="text-xs leading-relaxed text-amber-100/80 sm:text-sm">
              {PRODUCT_IDENTITY.disclaimerBody}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
