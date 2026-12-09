import { handle, requireSession } from "@/lib/auth/server";
import { prisma } from "@/lib/db";
import { buildCcfTemplate } from "@/lib/ingest/ccf-template";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Downloadable CCF workbook template, with the document library's Source Section IDs as it is now. */
export const GET = handle(async () => {
  await requireSession();
  const rows = await prisma.citation.findMany({
    select: { sourceSectionId: true, sectionName: true, framework: { select: { sourceId: true, name: true } } },
    orderBy: [{ framework: { sourceId: "asc" } }, { sourceSectionId: "asc" }],
  });
  const file = buildCcfTemplate(rows.map((r) => ({ parentSourceId: r.framework.sourceId, source: r.framework.name, sectionId: r.sourceSectionId, sectionName: r.sectionName })));
  return new Response(file, {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="CCF-template.xlsx"', "Cache-Control": "no-store" },
  });
});
