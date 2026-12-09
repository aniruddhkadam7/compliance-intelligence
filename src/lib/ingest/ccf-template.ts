// Downloadable CCF workbook template: the same sheets and column headings as the client's CCF workbook, so a filled-in
// copy is imported by the existing control-workbook importer (source-id-workbook.ts, "controls" mode).
//
//   Instructions            how to fill it in
//   Control Framework (CCF) the control register (one row per control)
//   Test Procedures         test procedures mapped to Source Section IDs (one row per test procedure)
//   Library (reference)     the Source Section IDs in the platform's document library now, to copy IDs from
//
// There is deliberately no "Citation Sources" sheet: the template changes custom controls and mappings only, never
// the document library. Rows whose control starts with EXAMPLE are ignored on import.
import * as XLSX from "xlsx";

export const CCF_TEMPLATE_SHEETS = { controls: "Control Framework (CCF)", procedures: "Test Procedures", library: "Library (reference)" } as const;

/** Control register columns, as headed in the client's CCF workbook. Only the first is required. */
export const CCF_CONTROL_HEADERS = [
  "New Common Control Name", "Scope (GRC/CSO/OT/DCJ)", "Control Categories", "Control Sub Category", "Common Control Title", "Control Objective",
  "Control Activity Statement (CCFv1.0)", "Control Activity Statement (CCFv2.0)", "Monitoring Statements", "Technical/Non-technical Control",
  "Standards Control Mapping (CCFv2.0)", "Product Implementation Guidance", "Mapped ISMS Standard Sub-Controls", "Product Team Facing? (CCFv2.0)",
  "Org. Level/Product Level (Proposed) v2.0", "Test Procedures", "Recommended Evidences (Go-live)", "Monitoring criteria", "Tools/Documents (CCF V2)",
  "Related GSK Standard",
] as const;

export const CCF_PROCEDURE_HEADERS = ["Control ID", "Test Procedure ID", "Test Procedure", "Source Section ID", "Source Section Name"] as const;

export interface LibraryRow { parentSourceId: string; source: string; sectionId: string; sectionName: string }

const EXAMPLE = "EXAMPLE-CCF-1";

export function buildCcfTemplate(library: LibraryRow[]) {
  const sample = library[0];
  const wb = XLSX.utils.book_new();

  const instructions = XLSX.utils.aoa_to_sheet([
    ["CCF workbook template"],
    [],
    ["How to use it"],
    ["1. Control Framework (CCF): one row per control. “New Common Control Name” (e.g. AM-CCF-1) is required and must be unique; the other columns are optional."],
    ["2. Test Procedures: one row per test procedure. “Control ID” must match a control name on Control Framework (CCF). “Test Procedure ID” is required (e.g. AM-CCF-1:TP1)."],
    ["3. Source Section ID: the obligations the test procedure maps to. Copy them from the Library (reference) sheet. Several IDs go in one cell, separated by new lines, commas or spaces."],
    ["4. Save as .xlsx (under 4 MB) and upload it on Data & Imports > Custom controls upload. Nothing changes until you select Confirm import."],
    [],
    ["Good to know"],
    ["• Rows whose control starts with EXAMPLE are ignored, so the example rows can stay."],
    ["• Importing replaces the current custom controls and their mappings. The previous mapping is kept in Import history, and each control's in-scope choice is kept by control name."],
    ["• A Source Section ID that is not in the document library is reported in the review step and not mapped; it is never guessed."],
    ["• This template does not change the document library. Library (reference) lists the library as it was when the template was downloaded; it is not imported."],
    ["• Do not rename the sheets or the column headings."],
  ]);
  instructions["!cols"] = [{ wch: 150 }];
  XLSX.utils.book_append_sheet(wb, instructions, "Instructions");

  const exampleControl: Record<string, string> = {
    "New Common Control Name": EXAMPLE, "Scope (GRC/CSO/OT/DCJ)": "CSO", "Control Categories": "Asset Management", "Control Sub Category": "Media Protection",
    "Common Control Title": "Media containing sensitive information is protected during transit.", "Control Objective": "Assets are formally managed throughout removal, transfers, and disposition.",
    "Test Procedures": "Inspect the media transport procedure and a sample of transport records.", "Recommended Evidences (Go-live)": "Media transport procedure; transport log.",
  };
  const controls = XLSX.utils.aoa_to_sheet([[...CCF_CONTROL_HEADERS], CCF_CONTROL_HEADERS.map((h) => exampleControl[h] ?? null)]);
  controls["!cols"] = CCF_CONTROL_HEADERS.map((h, i) => ({ wch: i === 0 ? 24 : Math.min(45, Math.max(18, h.length + 2)) }));
  XLSX.utils.book_append_sheet(wb, controls, CCF_TEMPLATE_SHEETS.controls);

  const procedures = XLSX.utils.aoa_to_sheet([
    [...CCF_PROCEDURE_HEADERS],
    [EXAMPLE, `${EXAMPLE}:TP1`, "Confirm that sensitive media in transit is encrypted with approved algorithms.", sample?.sectionId ?? null, sample?.sectionName ?? null],
  ]);
  procedures["!cols"] = [{ wch: 18 }, { wch: 22 }, { wch: 70 }, { wch: 22 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, procedures, CCF_TEMPLATE_SHEETS.procedures);

  const lib = XLSX.utils.aoa_to_sheet([
    ["Parent Source ID", "Authoritative Source", "Source Section ID", "Source Section Name"],
    ...library.map((r) => [r.parentSourceId, r.source, r.sectionId, r.sectionName]),
  ]);
  lib["!cols"] = [{ wch: 16 }, { wch: 60 }, { wch: 18 }, { wch: 80 }];
  lib["!autofilter"] = { ref: `A1:D${library.length + 1}` };
  XLSX.utils.book_append_sheet(wb, lib, CCF_TEMPLATE_SHEETS.library);

  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx", compression: true }));
}
