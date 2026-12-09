import Link from "next/link";
import { ArrowRight, GitCompareArrows, ListChecks, ShieldCheck, type LucideIcon } from "lucide-react";
import { listReferenceImpact } from "@/lib/updates/reference-impact";
import { formatNumber } from "@/lib/utils";

/**
 * Dashboard figures for GSK's control framework: controls, their test procedures, and the controls each framework
 * update affects. Static data from the team's Change Analytics workbook (src/data/framework-update-impact.json), the
 * same figures Change Analytics shows, so they are there whether or not custom controls have been uploaded.
 */
export async function ControlMetrics() {
  const updates = await listReferenceImpact();
  if (!updates.length) return null;
  const { totalControls, totalTestProcedures } = updates[0];
  const byImpact = [...updates].sort((a, b) => b.affectedControls - a.affectedControls);

  return (
    <section className="mb-7">
      <div className="mb-3">
        <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Dashboard</div>
        <h2 className="mt-0.5 text-[17px] font-semibold tracking-tight text-fg">GSK control framework</h2>
      </div>
      <div className="grid gap-3 lg:grid-cols-[1fr_1fr_2fr]">
        <Figure icon={ShieldCheck} value={totalControls} label="GSK controls" sub="In the control framework" href="/controls" />
        <Figure icon={ListChecks} value={totalTestProcedures} label="Test procedures" sub={`Across the ${formatNumber(totalControls)} controls`} href="/controls" />
        <Link href="/change-analytics" className="group rounded-xl border border-border bg-surface px-5 py-4 shadow-xs transition-colors hover:border-border-strong">
          <div className="flex items-center gap-2 text-[12.5px] font-medium text-fg-2">
            <GitCompareArrows className="size-4 text-highlight" />
            Controls affected when an update is installed
            <ArrowRight className="ml-auto size-3.5 text-muted transition-transform group-hover:translate-x-0.5" />
          </div>
          <ul className="mt-3 space-y-2">
            {byImpact.map((u) => (
              <li key={u.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
                <span className="truncate text-[12.5px] text-fg">
                  {u.family} <span className="tabular text-muted">{u.previous} → {u.current}</span>
                </span>
                <span className="text-[12.5px] tabular text-fg-2">
                  <b className="font-semibold text-fg">{formatNumber(u.affectedControls)}</b> of {formatNumber(u.totalControls)}
                </span>
                <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                  <span className="block h-full rounded-full bg-highlight" style={{ width: `${(u.affectedControls / u.totalControls) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </Link>
      </div>
      <p className="mt-2 text-[11px] text-subtle">Figures from the Change Analytics workbook. A control is affected when at least one of its test procedures maps to different sections in the new version.</p>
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
