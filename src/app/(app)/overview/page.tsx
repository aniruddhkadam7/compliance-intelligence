import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, DatabaseZap, Gauge, Layers, RefreshCcw, type LucideIcon } from "lucide-react";
import { EmptyState, Page } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { prisma } from "@/lib/db";
import { publisherOf } from "@/lib/queries/sources";
import { listFrameworks } from "@/lib/queries/frameworks";
import { TERMS } from "@/lib/terms";
import { Capabilities } from "./capabilities";
import { ControlMetrics } from "./control-metrics";
import { RollbackWord } from "./rollback-word";

export const dynamic = "force-dynamic";
export const metadata = { title: TERMS.overview };

const LAW = "Law or Regulation";

const HEADLINES: { icon: LucideIcon; title: string; sub: string; detail: string; href: string }[] = [
  { icon: Layers, title: "Every rule you answer to.", sub: "One map of your controls.", detail: "Every law, regulation, standard and framework in scope, broken into obligations and linked to the controls you already run.", href: "/frameworks" },
  { icon: RefreshCcw, title: "Compliance that keeps pace", sub: "with the rules.", detail: "Connectors watch official sources for new versions. When you install one, Change Analytics lists the affected controls for you to approve or reject.", href: "/sources" },
  { icon: Gauge, title: "Know where you stand.", sub: "Against every rule that applies.", detail: "Your controls with the frameworks and obligations they are mapped to. Met / partly met / open classification is planned.", href: "/controls" },
];

const tally = (items: string[]) => [...items.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>())];

/** Yellow label used on the hero and the closing banner. */
function Tag({ children }: { children: React.ReactNode }) {
  return <span className="inline-block rounded bg-highlight-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#2e2e38]">{children}</span>;
}

/** Overview: GSK's control framework figures, then what the platform does, with the size of the document library. */
export default function OverviewPage() {
  // The hero shows at once; the dashboard and the library figures load side by side and stream in as each is ready.
  return (
    <Page>
      {/* Hero */}
      <section className="mb-4 rounded-xl border border-border bg-surface px-6 py-6 shadow-xs sm:px-7">
        <div className="border-l-[3px] border-highlight pl-5">
          <Tag>Regulatory Intelligence</Tag>
          <div className="mt-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Your compliance landscape, connected</div>
          <h1 className="mt-1.5 text-[26px] font-semibold leading-[1.2] tracking-tight text-fg sm:text-[30px]">One regulatory <RollbackWord>landscape</RollbackWord>.<br />One connected view of compliance.</h1>
          <p className="mt-3 max-w-5xl text-[13px] leading-relaxed text-muted">Regulations multiply every year. Obligations evolve, frameworks overlap, and manually mapping them to existing controls creates unnecessary complexity.</p>
          <p className="mt-2 max-w-5xl text-[13px] leading-relaxed text-muted">The platform tracks official sources for new framework versions, keeps a connected library of frameworks and their relationships, and shows which of your controls each version change affects. Control mappings today come from the manually prepared Excel mapping workbook; AI-powered regulatory analysis and automatic control mapping are planned.</p>
        </div>
      </section>

      {/* Headline bar: detail on hover, each opens the page behind it */}
      <section className="relative z-10 mb-7 grid divide-y divide-border rounded-xl border border-border bg-surface shadow-xs md:grid-cols-3 md:divide-x md:divide-y-0">
        {HEADLINES.map((h) => (
          <Link key={h.title} href={h.href} className="group relative flex items-start gap-3 px-4 py-3.5 outline-none transition-colors first:rounded-l-xl last:rounded-r-xl hover:bg-accent-soft focus-visible:bg-accent-soft">
            <h.icon className="mt-0.5 size-4 shrink-0 text-fg-2" />
            <span className="min-w-0">
              <span className="block text-[13px] font-medium text-fg">{h.title}</span>
              <span className="block text-[11.5px] text-fg-2">{h.sub}</span>
            </span>
            <span role="tooltip" className="pointer-events-none absolute left-2 top-full z-20 mt-2 w-[290px] max-w-[calc(100vw-2rem)] translate-y-1 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-[12.5px] leading-snug text-fg-2 opacity-0 shadow-pop transition duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
              {h.detail}
            </span>
          </Link>
        ))}
      </section>

      {/* Dashboard: GSK control framework figures */}
      <Suspense fallback={<SectionSkeleton height="h-[150px]" />}>
        <ControlMetrics />
      </Suspense>

      <Suspense fallback={<SectionSkeleton height="h-[320px]" />}>
        <Library />
      </Suspense>
    </Page>
  );
}

function SectionSkeleton({ height }: { height: string }) {
  return (
    <section className="mb-7 space-y-3">
      <Skeleton className="h-8 w-56" />
      <Skeleton className={height} />
    </section>
  );
}

/** Capabilities with the size of the document library, and the closing banner. */
async function Library() {
  // The current version of each framework, exactly as the Source Document Library lists them, so every count here
  // matches the filtered list its tile opens.
  const docs = (await prisma.framework.count()) ? (await listFrameworks({ q: "", type: "", jurisdiction: "", group: "", publisher: "" })).filter((d) => d.versionStatus === "CURRENT") : [];
  if (docs.length === 0) {
    return (
      <Card>
        <EmptyState icon={DatabaseZap} title="No authoritative documents loaded" description="Load the document library to populate the platform."
          action={<Button asChild variant="primary"><Link href="/data">Go to {TERMS.data}</Link></Button>} />
      </Card>
    );
  }

  // Framework coverage: documents by publisher, plus laws and jurisdictions; largest first.
  const lib = (p: Record<string, string>) => `/frameworks?${new URLSearchParams({ versions: "current", ...p })}`;
  const coverage = [
    ...tally(docs.map((d) => publisherOf(d.name))).filter(([k]) => k !== "Other").map(([label, n]) => ({ n, label, href: lib({ publisher: label }) })),
    { n: docs.filter((d) => d.type === LAW).length, label: "Laws and regulations", href: lib({ type: LAW }) },
    { n: new Set(docs.map((d) => d.jurisdiction).filter((j) => j && j !== "Global")).size, label: "Jurisdictions", href: lib({ sort: "jurisdiction" }) },
  ].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));

  return (
    <>
      {/* Capabilities */}
      <section className="mb-7">
        <div className="mb-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Capabilities</div>
          <h2 className="mt-0.5 text-[17px] font-semibold tracking-tight text-fg">What the platform offers</h2>
        </div>
        <Capabilities frameworks={docs.length} frameworksHref={lib({})} coverage={coverage} />
      </section>

      {/* Closing banner */}
      <section className="grid overflow-hidden rounded-xl border border-border bg-surface shadow-xs md:grid-cols-[1.15fr_1fr]">
        <div className="px-7 py-8">
          <Tag>Regulatory Intelligence</Tag>
          <h2 className="mt-3 text-[24px] font-semibold leading-[1.2] tracking-tight text-fg">Stay ahead of change.<br />Stay connected to compliance.</h2>
          <p className="mt-2 text-[13px] text-muted">A smarter way to navigate evolving regulations and connect obligations to the controls that matter.</p>
          <Link href="/controls" className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-highlight px-3.5 py-2 text-[12px] font-semibold text-[#2e2e38] transition hover:bg-highlight-hover">
            Track your compliance <ArrowRight className="size-3.5" />
          </Link>
        </div>
        {/* Line art in the feature colour: green, or GSK orange with the client colours. */}
        <div aria-hidden className="relative hidden min-h-[200px] bg-gradient-to-br from-feature-soft/30 to-feature-soft md:block">
          <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
            {[0, 1, 2, 3, 4].map((i) => (
              <path key={i} d={`M -20 ${170 - i * 18} C 90 ${110 - i * 20}, 170 ${230 - i * 16}, 260 ${150 - i * 22} S 380 ${60 - i * 8}, 430 ${90 - i * 14}`}
                fill="none" stroke="var(--feature)" strokeOpacity={0.1 + i * 0.03} strokeWidth={1.2} />
            ))}
            <path d="M 250 230 C 300 160, 330 140, 420 120 L 420 230 Z" fill="var(--feature)" fillOpacity={0.06} />
            {[[300, 70, 4.5], [345, 122, 3], [380, 150, 4], [318, 172, 5], [255, 105, 2.5], [372, 40, 2.5]].map(([x, y, r]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="var(--feature)" fillOpacity={0.55} />
            ))}
          </svg>
        </div>
      </section>
    </>
  );
}
