"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { NAV } from "@/components/shell/nav";

const ITEMS = NAV.flatMap((g) => g.items);

/** Status line under the title; changes if loading takes a while, so a slow first load never looks stuck. */
const STEPS: [number, string][] = [
  [0, "Preparing your view…"],
  [2500, "Fetching the latest data…"],
  [7000, "Almost there. The first load after a while can take a few seconds."],
];

/**
 * Shown while a page or its data loads: the page's name and icon, an animated progress line in the brand gradient,
 * and placeholder cards in the shape of a page, so a menu click never shows a blank area.
 */
export function PageSkeleton() {
  const pathname = usePathname();
  const item = ITEMS.find((i) => pathname === i.href || pathname.startsWith(i.href + "/"));
  const Icon = item?.icon ?? Loader2;
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timers = STEPS.slice(1).map(([ms], i) => setTimeout(() => setStep(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className="mx-auto w-full max-w-[1480px] px-4 py-5 sm:px-6" role="status" aria-live="polite" aria-busy="true">
      {/* Page heading with the loading state */}
      <div className="mb-5 flex items-center gap-3.5">
        <div className="relative grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-surface shadow-xs">
          <Icon className={item ? "size-5 text-highlight" : "size-5 animate-spin text-highlight"} />
          <span aria-hidden className="loading-ring absolute -inset-px rounded-xl border-2 border-highlight/60" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Loading</div>
          <div className="truncate text-[18px] font-semibold tracking-tight text-fg">{item?.label ?? "Opening page"}</div>
        </div>
      </div>

      {/* Indeterminate progress line in the brand gradient */}
      <div aria-hidden className="relative mb-2 h-[3px] overflow-hidden rounded-full bg-surface-3">
        <div className="loading-bar gsk-gradient absolute inset-y-0 w-1/3 rounded-full" />
      </div>
      <p className="mb-6 text-[12.5px] text-muted transition-opacity">{STEPS[step][1]}</p>

      {/* Placeholder cards in the shape of a page */}
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-xl border border-border bg-surface px-5 py-4 shadow-xs">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="mt-3 h-7 w-20" />
            <Skeleton className="mt-2 h-2.5 w-36" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-5 shadow-xs xl:col-span-2">
          <Skeleton className="mb-4 h-4 w-48" />
          <div className="space-y-2.5">
            {[92, 84, 88, 76, 90, 70, 82].map((w, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-3 w-16 shrink-0" />
                <Skeleton className="h-3" style={{ width: `${w}%` }} />
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
          <Skeleton className="mb-4 h-4 w-36" />
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i}>
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="mt-1.5 h-2.5 w-1/2" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <span className="sr-only">Loading {item?.label ?? "page"}</span>
    </div>
  );
}
