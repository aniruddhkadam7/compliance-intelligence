import Link from "next/link";
import { ArrowRight, GitCompareArrows, ListChecks, ShieldCheck, Upload, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { DEMO_KEYS, getDemoState, statusOf, type DemoKey } from "@/lib/demo/state";
import { affectedControlNames, listReferenceImpact } from "@/lib/updates/reference-impact";
import { TERMS } from "@/lib/terms";
import { formatNumber } from "@/lib/utils";

/**
 * Dashboard figures for GSK's control framework, by the same rules as Change Analytics: nothing until the custom
 * controls (CCF) are uploaded; then the uploaded controls and their test procedures, and, for each framework update
 * installed in Sources, how many of the uploaded controls it affects (from the Change Analytics workbook).
 */
export async function ControlMetrics() {
  const [controls, procedures, state] = await Promise.all([
    prisma.ccfControl.count(),
    prisma.testProcedure.count({ where: { kind: "PROCEDURE" } }),
    getDemoState(),
  ]);

  const installed = (await listReferenceImpact()).filter((u) => (DEMO_KEYS as string[]).includes(u.key) && statusOf(state, u.key as DemoKey) === "UPDATED");
  const impact = controls
    ? await Promise.all(installed.map(async (u) => {
        const names = [...(await affectedControlNames(u.key))];
        return { ...u, affected: names.length ? await prisma.ccfControl.count({ where: { controlName: { in: names } } }) : 0 };
      }))
    : [];
  impact.sort((a, b) => b.affected - a.affected);

  return (
    <section className="mb-7">
      <div className="mb-3">
        <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Dashboard</div>
        <h2 className="mt-0.5 text-[17px] font-semibold tracking-tight text-fg">GSK control framework</h2>
      </div>
      {!controls ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border-strong bg-surface px-5 py-5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold text-fg">No GSK controls uploaded yet</div>
            <p className="mt-0.5 text-[12.5px] text-muted">Upload the CCF to see the number of GSK controls, their test procedures, and the controls each framework update affects.</p>
          </div>
          <Button asChild variant="primary" size="sm"><Link href="/data?tab=import"><Upload /> Go to {TERMS.data}</Link></Button>
        </div>
      ) : (
        <>
          <div className="grid gap-3 lg:grid-cols-[1fr_1fr_2fr]">
            <Figure icon={ShieldCheck} value={controls} label="GSK controls" sub="Uploaded in the CCF" href="/controls" />
            <Figure icon={ListChecks} value={procedures} label="Test procedures" sub={`Across the ${formatNumber(controls)} controls`} href="/controls" />
            <Link href={impact.length ? "/change-analytics" : "/sources"} className="group rounded-xl border border-border bg-surface px-5 py-4 shadow-xs transition-colors hover:border-border-strong">
              <div className="flex items-center gap-2 text-[12.5px] font-medium text-fg-2">
                <GitCompareArrows className="size-4 text-highlight" />
                Controls affected when an update is installed
                <ArrowRight className="ml-auto size-3.5 text-muted transition-transform group-hover:translate-x-0.5" />
              </div>
              {impact.length ? (
                <ul className="mt-3 space-y-2">
                  {impact.map((u) => (
                    <li key={u.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
                      <span className="truncate text-[12.5px] text-fg">
                        {u.family} <span className="tabular text-muted">{u.previous} → {u.current}</span>
                      </span>
                      <span className="text-[12.5px] tabular text-fg-2">
                        <b className="font-semibold text-fg">{formatNumber(u.affected)}</b> of {formatNumber(controls)}
                      </span>
                      <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                        <span className="block h-full rounded-full bg-highlight" style={{ width: `${Math.min(100, (u.affected / controls) * 100)}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[12.5px] text-muted">No framework update installed yet. Install one in {TERMS.sources} to see how many controls it affects.</p>
              )}
            </Link>
          </div>
          <p className="mt-2 text-[11px] text-subtle">Controls and test procedures as uploaded. A control is affected when at least one of its test procedures maps to different sections in the new version (Change Analytics workbook).</p>
        </>
      )}
    </section>
  );
}

function Figure({ icon: Icon, value, label, sub, href }: { icon: LucideIcon; value: number; label: string; sub: string; href: string }) {
  return (
    <Link href={href} className="group flex flex-col rounded-xl border border-border bg-surface px-5 py-4 shadow-xs transition-colors hover:border-border-strong">
      <div className="flex items-center gap-2 text-[12.5px] font-medium text-fg-2">
        <Icon className="size-4 text-highlight" />
        {label}
        <ArrowRight className="ml-auto size-3.5 text-muted transition-transform group-hover:translate-x-0.5" />
      </div>
      <div className="mt-auto pt-4 text-[40px] font-semibold leading-none tracking-tight text-fg tabular">{formatNumber(value)}</div>
      <div className="mt-1.5 text-[12px] text-muted">{sub}</div>
    </Link>
  );
}
