// Sections of an EU act from the Publications Office's consolidated text (XHTML from CELLAR), copied verbatim.
// The consolidated XHTML is regular: chapter and section headings ("title-division-1/2"), one "eli-subdivision" block
// per article ("art_N") with its number and title, numbered paragraphs ("no-parag"), lettered points in a two-column
// list, and annexes ("anx_N"). Amendment markers ("▼B", "▼M1") and footnotes are not part of the text.
import type { FetchedSection } from "./types";

/** "article": one section per article, named "Article 8 <title>" (GDPR in the library). "paragraph": one per
 * numbered paragraph, "Article 6(1)", under its chapter and section, plus one per annex (EU AI Act in the library). */
export type Granularity = "article" | "paragraph";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string) =>
  s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITIES[e.toLowerCase()] ?? m);

/** Plain text of a fragment: list labels and paragraph numbers stay on the line of their text. */
export function fragmentText(html: string) {
  return decode(
    html
      .replace(/<div class="list grid-list-column-1">\s*<span>([\s\S]*?)<\/span>\s*<\/div>\s*<div class="grid-list-column-2">/g, "\n$1 ")
      .replace(/<span class="no-parag">([\s\S]*?)<\/span>/g, "\n$1 ")
      .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/g, "\n")
      .replace(/<\/t[dh]>/g, " ")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[  -​ ]/g, " ")
    .replace(/[‘’]/g, "'")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    // A label on its own line ("1." / "(a)") joins the text that follows it.
    .replace(/^(\(?[\da-z]{1,4}[.)])\n/gim, "$1 ");
}

const SMALL = new Set(["a", "an", "and", "as", "at", "by", "for", "in", "of", "on", "or", "the", "to", "with"]);
/** "HIGH-RISK AI SYSTEMS" → "High-Risk AI Systems", as chapter titles are written in the library. */
export function titleCase(s: string) {
  return s.toLowerCase().split(" ").map((w, i) =>
    w.split("-").map((p, j) => (p === "ai" ? "AI" : i > 0 && j === 0 && SMALL.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join("-"),
  ).join(" ");
}

// Headings as one line; a stray closing quote mark (present in some consolidated texts) is dropped.
const firstText = (html: string, cls: string) => {
  const m = html.match(new RegExp(`<p class="${cls}"[^>]*>([\\s\\S]*?)</p>`));
  return m ? fragmentText(m[1]).replace(/\n/g, " ").replace(/['"]+$/, "") : "";
};

/**
 * Numbered paragraphs of an article body in rising order: 1, 2, 3 … (a paragraph deleted by amendment leaves a gap),
 * with paragraphs inserted by amendment ("1a", "1b") after their base number. A number that does not rise (a
 * provision quoted in an amending article) is text.
 */
function paragraphs(body: string) {
  const marks = [...body.matchAll(/<div class="norm">\s*<span class="no-parag">\s*(\d+)([a-z]?)\./g)];
  const kept: { n: string; at: number }[] = [];
  let last = 0;
  for (const m of marks) {
    const num = parseInt(m[1], 10), inserted = !!m[2];
    if ((!inserted && num > last) || (inserted && last > 0 && num === last)) { kept.push({ n: m[1] + m[2], at: m.index! }); last = num; }
  }
  if (!kept.length) return null;
  return kept.map((p, i) => {
    // Text before paragraph 1 (rare) belongs to it; each paragraph runs to the next one.
    const from = i === 0 ? 0 : p.at;
    return { n: p.n, html: body.slice(from, kept[i + 1]?.at ?? body.length) };
  });
}

export function parseConsolidatedText(xhtml: string, granularity: Granularity): FetchedSection[] {
  const doc = xhtml
    .replace(/<p class="modref">[\s\S]*?<\/p>/g, "")
    .replace(/<p class="arrow">[\s\S]*?<\/p>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const text = doc;

  // Headings, articles and annexes; the footnotes block (between the articles and the annexes) is a marker that ends
  // the last article and is itself skipped.
  const marker = /<p class="title-division-1"[^>]*>([\s\S]*?)<\/p>\s*(?:<p class="title-division-2"[^>]*>([\s\S]*?)<\/p>)?|<div class="eli-subdivision" id="art_[^"]+">|<div id="anx_[^"]+">|<div class="eli-subdivision" id="fnp_[^"]*">/g;
  const hits = [...text.matchAll(marker)];
  const sections: FetchedSection[] = [];
  let chapter = "", section = "";

  hits.forEach((h, i) => {
    const block = text.slice(h.index! + h[0].length, hits[i + 1]?.index ?? text.length);
    if (h[1] !== undefined) {
      const label = fragmentText(h[1]).replace(/\n/g, " "), title = h[2] ? fragmentText(h[2]).replace(/\n/g, " ") : "";
      const [kind, num] = label.split(/\s+/);
      if (/^chapter$/i.test(kind)) { chapter = `Chapter ${num}${title ? ` ${titleCase(title)}` : ""}`; section = ""; }
      else if (/^section$/i.test(kind)) section = `Section ${num}${title ? ` ${title}` : ""}`;
      return;
    }
    if (h[0].includes('id="fnp_')) return;
    if (h[0].startsWith('<div id="anx_')) {
      if (granularity === "article") return;
      const label = firstText(block, "title-annex-1").replace(/^ANNEX/i, "Annex");
      const title = firstText(block, "title-annex-2");
      const body = block.replace(/<p class="title-annex-[12]"[^>]*>[\s\S]*?<\/p>/g, "");
      if (label) sections.push({ identifier: label, title, text: fragmentText(body), path: [], contentType: "annex" });
      return;
    }
    const article = firstText(block, "title-article-norm");
    if (!/^Article\s+\d/i.test(article)) return;
    const title = firstText(block, "stitle-article-norm");
    const body = block.replace(/<p class="title-article-norm"[^>]*>[\s\S]*?<\/p>/, "").replace(/<div class="eli-title"[^>]*>[\s\S]*?<\/div>/, "");
    if (granularity === "article") {
      sections.push({ identifier: title ? `${article} ${title}` : article, title, text: fragmentText(body), path: [] });
      return;
    }
    const path = [chapter, section].filter(Boolean);
    const paras = paragraphs(body);
    if (!paras) sections.push({ identifier: article, title, text: fragmentText(body), path });
    else for (const p of paras) sections.push({ identifier: `${article}(${p.n})`, title, text: fragmentText(p.html), path, parentIdentifier: article });
  });
  return sections;
}
