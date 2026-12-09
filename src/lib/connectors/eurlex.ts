// EU legislation via the Publications Office CELLAR SPARQL endpoint.
// Follows CDM relationships from the base act: consolidated versions, corrigenda, amending acts.
// "Get new version" downloads the latest consolidated text from CELLAR (XHTML) and splits it into sections.
import type { CheckContext, CheckResult, ConnectorDefinition, DetectedChange, FetchedContent } from "./types";
import { ConnectorError, fetchJson, fetchWithTimeout, stableHash } from "./http";
import { parseConsolidatedText, type Granularity } from "./eurlex-text";
import { comparableVersion } from "./status";

const SPARQL = "https://publications.europa.eu/webapi/rdf/sparql";

type Kind = "consolidated" | "corrigendum" | "amendment";
interface Item { celex: string; date: string | null; kind: Kind }

function query(celex: string) {
  return `PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>
SELECT ?celex ?date ?rel WHERE {
  ?act cdm:resource_legal_id_celex "${celex}"^^<http://www.w3.org/2001/XMLSchema#string> .
  { ?w cdm:resource_legal_corrects_resource_legal ?act . BIND("corrigendum" AS ?rel) }
  UNION { ?w cdm:act_consolidated_consolidates_resource_legal ?act . BIND("consolidated" AS ?rel) }
  UNION { ?w cdm:resource_legal_amends_resource_legal ?act . BIND("amendment" AS ?rel) }
  ?w cdm:resource_legal_id_celex ?celex .
  OPTIONAL { ?w cdm:work_date_document ?date }
} ORDER BY ?date`;
}

interface SparqlResult { results: { bindings: { celex: { value: string }; date?: { value: string }; rel: { value: Kind } }[] } }

const eurlexUrl = (celex: string) => `https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:${encodeURIComponent(celex)}`;

const CHANGE_FOR: Record<Kind, { type: DetectedChange["changeType"]; noun: string }> = {
  consolidated: { type: "VERSION_CHANGE", noun: "consolidated version" },
  corrigendum: { type: "CONTENT_CHANGE", noun: "corrigendum" },
  amendment: { type: "NEW_PUBLICATION", noun: "amending act" },
};

/** Publications related to the act in CELLAR: its consolidated texts, corrigenda and amending acts. */
async function relatedPublications(baseCelex: string) {
  // Consolidated texts of this act share its number: 3YYYYRNNNN → 0YYYYRNNNN-<date>.
  const consolidatedPrefix = "0" + baseCelex.slice(1);
  const url = `${SPARQL}?query=${encodeURIComponent(query(baseCelex))}`;
  const { res, data } = await fetchJson<SparqlResult>(url, { headers: { Accept: "application/sparql-results+json" }, timeoutMs: 50_000 });
  if (!data) throw new ConnectorError("Empty SPARQL response", res.status);
  const items: Item[] = data.results.bindings
    .map((b) => ({ celex: b.celex.value, date: b.date?.value ?? null, kind: b.rel.value }))
    // The consolidation predicate also returns other acts' consolidations that this act amended.
    .filter((i) => i.kind !== "consolidated" || i.celex.startsWith(consolidatedPrefix));
  return { res, unique: [...new Map(items.map((i) => [i.celex, i])).values()] };
}

const newestConsolidated = (items: Item[]) => items.filter((i) => i.kind === "consolidated").sort((a, b) => (a.celex < b.celex ? 1 : -1))[0];

function makeCheck(baseCelex: string, label: string) {
  return async (ctx: CheckContext): Promise<CheckResult> => {
    const { res, unique } = await relatedPublications(baseCelex);
    const latestConsolidated = newestConsolidated(unique);
    const detectedVersion = latestConsolidated?.celex ?? baseCelex;
    const known = new Set(((ctx.state as { items?: Item[] } | null)?.items ?? []).map((i) => i.celex));
    const changes: DetectedChange[] = [];

    if (!ctx.state) {
      // Baseline: the workbook cites the original act; report later publications once, aggregated.
      const later = unique;
      if (later.length)
        changes.push({
          changeType: "NEW_PUBLICATION",
          title: `${label}: ${later.length} publications since the original act`,
          summary: `The workbook cites the original act (CELEX ${baseCelex}). CELLAR lists ${count(later, "amendment")} amending act(s), ${count(later, "corrigendum")} corrigenda and ${count(later, "consolidated")} consolidated version(s). Latest consolidated text: ${latestConsolidated?.celex ?? "none"}.`,
          previousValue: baseCelex,
          newValue: detectedVersion,
          details: { items: later.map((i) => ({ ...i, url: eurlexUrl(i.celex) })) },
        });
    } else {
      for (const i of unique.filter((x) => !known.has(x.celex))) {
        const c = CHANGE_FOR[i.kind];
        changes.push({
          changeType: c.type,
          title: `${label}: new ${c.noun} ${i.celex}`,
          summary: `Published ${i.date ?? "(date not stated)"}. ${i.kind === "consolidated" ? "A new consolidated text incorporates amendments or corrections." : i.kind === "corrigendum" ? "A correction to the published text." : "An act that amends this regulation."}`,
          previousValue: (ctx.currentVersion as string) ?? null,
          newValue: i.celex,
          details: { ...i, url: eurlexUrl(i.celex) },
        });
      }
    }

    return {
      httpStatus: res.status,
      detectedVersion,
      contentHash: stableHash(unique.map((i) => i.celex).sort()),
      state: { items: unique },
      changes,
      message: ctx.state ? (changes.length ? `${changes.length} new publication${changes.length === 1 ? "" : "s"} since the previous check` : `No new publications since the previous check (${unique.length} related publications known)`) : `Baseline recorded: ${unique.length} related publications; latest consolidated ${detectedVersion}`,
      details: { latestConsolidated: latestConsolidated ?? null, counts: { amendments: count(unique, "amendment"), corrigenda: count(unique, "corrigendum"), consolidated: count(unique, "consolidated") } },
    };
  };
}

const count = (items: Item[], k: Kind) => items.filter((i) => i.kind === k).length;

/** "02024R1689-20260727" → "2026-07-27". */
const consolidationDate = (celex: string) => celex.match(/-(\d{4})(\d{2})(\d{2})$/)?.slice(1).join("-") ?? null;

/**
 * Downloads the newest consolidated text of the act (the original act if none exists) from CELLAR as XHTML and splits
 * it into sections the way the library holds this act. The version is the consolidation year, as EU texts are
 * labelled in the library ("2016", "2026").
 */
function makeFetchContent(baseCelex: string, opts: { title: string; shortTitle: string; granularity: Granularity }) {
  return async (ctx: { state: Record<string, unknown> | null }): Promise<FetchedContent> => {
    const known = ((ctx.state as { items?: Item[] } | null)?.items ?? []) as Item[];
    const latest = newestConsolidated(known) ?? newestConsolidated((await relatedPublications(baseCelex)).unique);
    const celex = latest?.celex ?? baseCelex;
    const res = await fetchWithTimeout(`https://publications.europa.eu/resource/celex/${encodeURIComponent(celex)}`, {
      headers: { Accept: "application/xhtml+xml", "Accept-Language": "eng" }, timeoutMs: 90_000,
    });
    if (!res.ok) throw new ConnectorError(`HTTP ${res.status} from publications.europa.eu for ${celex}`, res.status);
    const sections = parseConsolidatedText(await res.text(), opts.granularity);
    if (!sections.length) throw new ConnectorError(`No articles found in the text of ${celex}`, res.status);
    const date = consolidationDate(celex);
    return {
      version: comparableVersion(celex) ?? celex,
      title: date ? `${opts.title} (consolidated ${date})` : opts.title,
      shortTitle: opts.shortTitle,
      publisher: "Publications Office of the EU",
      documentType: "Law or Regulation",
      publishedDate: date ?? latest?.date ?? null,
      sourceUrl: eurlexUrl(celex),
      sections,
    };
  };
}

export const eurlexConnectors: ConnectorDefinition[] = [
  {
    id: "eurlex-gdpr",
    name: "GDPR · EUR-Lex CELLAR",
    sourceName: "Regulation (EU) 2016/679 (GDPR)",
    publisher: "Publications Office of the EU",
    mechanism: "SPARQL",
    officialUrl: eurlexUrl("32016R0679"),
    endpointUrl: SPARQL,
    pollingMinutes: 1440,
    framework: { family: "GDPR" },
    description: "Queries CELLAR for consolidated versions, corrigenda and amending acts linked to CELEX 32016R0679, and downloads the latest consolidated text in full.",
    check: makeCheck("32016R0679", "GDPR"),
    fetchContent: makeFetchContent("32016R0679", {
      title: "Regulation (EU) 2016/679 of the European Parliament and of the Council of the European Union (GDPR - General Data Protection Regulation)",
      shortTitle: "GDPR", granularity: "article",
    }),
  },
  {
    id: "eurlex-ai-act",
    name: "EU AI Act · EUR-Lex CELLAR",
    sourceName: "Regulation (EU) 2024/1689 (AI Act)",
    publisher: "Publications Office of the EU",
    mechanism: "SPARQL",
    officialUrl: eurlexUrl("32024R1689"),
    endpointUrl: SPARQL,
    pollingMinutes: 1440,
    framework: { family: "EU AI Act" },
    description: "Queries CELLAR for consolidated versions, corrigenda and amending acts linked to CELEX 32024R1689, and downloads the latest consolidated text in full.",
    check: makeCheck("32024R1689", "EU AI Act"),
    fetchContent: makeFetchContent("32024R1689", {
      title: "European Union Artificial Intelligence Act (EU AI Act)",
      shortTitle: "EU AI Act", granularity: "paragraph",
    }),
  },
];
