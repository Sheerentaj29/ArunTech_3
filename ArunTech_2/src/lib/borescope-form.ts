// ─── Borescope Inspection Report — form-state model ───
//
// ELEVENTH main report module (alongside Piping / Vessel / Tank / Metro /
// VBT / ECT / RFET / Hardness / UT (GOV) / RLA). Fully independent storage:
// the BorescopeInspection table holds only the report identity + workflow
// columns; ALL report content lives in the `formState` JSON column (plain
// strings/numbers inside, never executable content) — the same storage model
// as HardnessInspection / UtGovReport. No other module's code, data or
// layout is touched.
//
// Structure follows the client's Borescope reference document
// ("124-C 702 Condenser — Borescope Inspection Report"):
//   1  Result and Conclusion                 (rich text — starts EMPTY)
//   2  Observation                           (rich text — starts EMPTY)
//   3  Tube Details                          (FIXED labels, editable values;
//                                              tube counts whole numbers only,
//                                              Tube Length numeric with the
//                                              fixed "m" unit)
//   4  Inspection Instrument Used            (FIXED labels, editable values;
//                                              Length numeric, decimals allowed)
//   5  Photographs – Tube Layout             (single upload, photo category
//                                              TUBE_LAYOUT)
//
// The former §6 per-tube subsections ("Borescope Report — Tube Sections")
// was REMOVED at the client's request (2026-12-21): the editor section, its
// add/remove controls and its report-generation output are gone; general
// inspection photographs (category PHOTO) are the photograph record. The
// `tubes` model field is kept only so older saved reports still normalize.

// The tube template ships with the reference's 52 tubes across 9 rows
// (Row 1: 4 → Row 9: 4); entries can be added or removed in the editor.
// NO sample report values are seeded: every text field and both fixed-label
// table value columns start EMPTY.

export const BORESCOPE_REPORT_TYPE = "BORES" as const;
export type BorescopeReportType = typeof BORESCOPE_REPORT_TYPE;

// ─── Section 3 — Tube Details: the FIXED two-column table ───
// Labels are FIXED (never editable, never removable — the editor renders
// them read-only and the PDF/Word print them verbatim); only the value
// column accepts input.
export const BORESCOPE_TUBE_DETAIL_FIELDS = [
  { key: "equipmentNo", label: "Equipment No." },
  { key: "equipmentDescription", label: "Equipment Description" },
  { key: "noOfTubes", label: "No. of Tubes" },
  { key: "inspectedTubes", label: "Inspected Tubes" },
  // The unit (m = metres) is FIXED: the editor shows it beside the value
  // input (never editable) and the PDF/Word print "<value> m" — the stored
  // value is the bare number, never carrying the unit.
  { key: "tubeLength", label: "Tube Length" },
  { key: "tubeMoc", label: "Tube MOC" },
] as const;

export type BorescopeTubeDetailKey = (typeof BORESCOPE_TUBE_DETAIL_FIELDS)[number]["key"];

// Numeric-only value cells (client request, 2026-12-21):
//   • whole numbers only — Tube Count / No. of Tubes / Inspected Tubes;
//   • decimals allowed — Tube Length (m) and the instrument Length.
// The editor filters keystrokes to these characters (no auto-inserted
// zeros — an empty cell stays empty while typing) and normalization
// strips anything else before saving.
export const BORESCOPE_TUBE_DETAIL_INT_KEYS: ReadonlySet<string> = new Set([
  "noOfTubes",
  "inspectedTubes",
]);
export const BORESCOPE_TUBE_DETAIL_DECIMAL_KEYS: ReadonlySet<string> = new Set([
  "tubeLength",
]);
export const BORESCOPE_INSTRUMENT_DECIMAL_KEYS: ReadonlySet<string> = new Set([
  "length",
]);

// ─── Section 4 — Inspection Instrument Used: the second FIXED table ───
export const BORESCOPE_INSTRUMENT_FIELDS = [
  { key: "inspectionInstrument", label: "Inspection Instrument" },
  { key: "model", label: "Model" },
  { key: "length", label: "Length" },
  { key: "referenceStandard", label: "Reference Standard" },
] as const;

export type BorescopeInstrumentKey = (typeof BORESCOPE_INSTRUMENT_FIELDS)[number]["key"];

// ─── Section 6 — one subsection per tube ───
// `row` and `tube` are EDITABLE strings (the employee can renumber, e.g.
// "Row 2" / "3"); the subsection NUMBER (6.1, 6.2 …) and the caption text
// are always COMPUTED — never typed. `photos` holds the BorescopePhoto ids
// in display order (files live on disk via the photos table).
export interface BorescopeTubeEntry {
  id: string;
  row: string;
  tube: string;
  photos: string[];
}

// ─── Cover sign-off — Prepared By / Reviewed By / Approved By ───
// Name, designation and date are typed per column; signature SCANS are
// photo uploads (categories SIGN_PREPARED / SIGN_REVIEWED / SIGN_APPROVED).
export interface BorescopeSignOffEntry {
  name: string;
  designation: string;
  date: string;
}

export interface BorescopeFormState {
  // 1 + 2 — rich text, both start EMPTY (nothing prefilled)
  resultConclusion: string;
  observation: string;

  // 3 + 4 — the two fixed-label tables (value strings only)
  tubeDetails: Record<BorescopeTubeDetailKey, string>;
  instrument: Record<BorescopeInstrumentKey, string>;

  // 5 — the tube layout photograph id (photo category TUBE_LAYOUT); kept in
  // formState so the saved report reopens with its image in place.
  tubeLayoutPhotoId: string;

  // Cover sign-off columns
  signOff: {
    prepared: BorescopeSignOffEntry;
    reviewed: BorescopeSignOffEntry;
    approved: BorescopeSignOffEntry;
  };

  // 6 — the tube subsections (52 in the initial template, add/remove freely)
  tubes: BorescopeTubeEntry[];


  // Removed sections — whitelisted section keys the user removed from the
  // report in the editor. Data is kept untouched, only the presentation is
  // suppressed; restoring is an explicit editor action.
  hiddenSections: string[];
}

// The removable section keys (single source of truth for the editor's
// remove buttons / restore panel and the PDF / Word hidden-section guards).
// The cover, sign-off and the general Inspection Photographs gallery are
// never removable.
export const BORESCOPE_REMOVABLE_SECTIONS: Array<{ key: string; label: string }> = [
  { key: "resultConclusion", label: "Result and Conclusion" },
  { key: "observation", label: "Observation" },
  { key: "tubeDetails", label: "Tube Details" },
  { key: "instrumentUsed", label: "Inspection Instrument Used" },
  { key: "tubeLayoutPhotos", label: "Photographs – Tube Layout" },
];
const BORESCOPE_REMOVABLE_KEYS = BORESCOPE_REMOVABLE_SECTIONS.map((s) => s.key);

// Whitelisted string list — only known section keys survive, deduped, capped.
function strList(v: unknown, keys: readonly string[], cap = 20): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v.slice(0, cap)) {
    const s = String(x ?? "").trim();
    if (keys.includes(s) && !out.includes(s)) out.push(s);
  }
  return out;
}

// Row ids are opaque, unique, stable strings (never indices — adding or
// removing a tube must not renumber the others; the subsection number is
// computed at render time as position + 1).
let rowSeq = 0;
function newRowId(): string {
  rowSeq += 1;
  return `b${Date.now().toString(36)}${rowSeq.toString(36)}`;
}

export function newBorescopeRowId(): string {
  return newRowId();
}

// ─── The initial tube template — the reference document's exact spread ───
// 52 tubes across 9 rows: Row 1 has 4 tubes, Row 2 has 5 … Row 5 has 8 …
// Row 9 has 4. Used ONLY as the structural starting point of NEW reports
// (rows/tube positions are template structure, not sample VALUES — every
// editable value still starts empty).
export const BORESCOPE_TEMPLATE_ROWS: number[] = [4, 5, 6, 7, 8, 7, 6, 5, 4];

export const BORESCOPE_TEMPLATE_TUBE_COUNT = BORESCOPE_TEMPLATE_ROWS.reduce(
  (a, b) => a + b, 0,
); // 52

// ─── Ordinal + heading helpers (shared by the editor, PDF and Word) ───
// 1 → "1st", 2 → "2nd", 3 → "3rd", 4 → "4th", 11 → "11th", 21 → "21st" …
export function borescopeOrdinal(n: number): string {
  const v = Math.max(1, Math.floor(Number(n) || 1));
  const mod100 = v % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${v}th`;
  switch (v % 10) {
    case 1: return `${v}st`;
    case 2: return `${v}nd`;
    case 3: return `${v}rd`;
    default: return `${v}th`;
  }
}

/** The tube subsection title: "Row 1 – 1st Tube" (the reference wording). */
export function borescopeTubeTitle(entry: BorescopeTubeEntry): string {
  const row = (entry.row ?? "").trim() || "1";
  const tube = (entry.tube ?? "").trim() || "1";
  return `Row ${row} – ${borescopeOrdinal(Number(tube) || 1)} Tube`;
}

function blankTube(row: number, tube: number): BorescopeTubeEntry {
  return {
    id: newBorescopeRowId(),
    row: String(row),
    tube: String(tube),
    photos: [],
  };
}

/** The 52-tube / 9-row template in reference order. */
export function defaultBorescopeTubes(): BorescopeTubeEntry[] {
  const tubes: BorescopeTubeEntry[] = [];
  BORESCOPE_TEMPLATE_ROWS.forEach((count, rowIdx) => {
    for (let t = 1; t <= count; t++) tubes.push(blankTube(rowIdx + 1, t));
  });
  return tubes;
}

export function defaultBorescopeFormState(): BorescopeFormState {
  const emptyTubeDetails = {} as Record<BorescopeTubeDetailKey, string>;
  for (const f of BORESCOPE_TUBE_DETAIL_FIELDS) emptyTubeDetails[f.key] = "";
  const emptyInstrument = {} as Record<BorescopeInstrumentKey, string>;
  for (const f of BORESCOPE_INSTRUMENT_FIELDS) emptyInstrument[f.key] = "";
  return {
    resultConclusion: "",
    observation: "",
    tubeDetails: emptyTubeDetails,
    instrument: emptyInstrument,
    tubeLayoutPhotoId: "",
    signOff: {
      prepared: { name: "", designation: "", date: "" },
      reviewed: { name: "", designation: "", date: "" },
      approved: { name: "", designation: "", date: "" },
    },
    tubes: defaultBorescopeTubes(),
    hiddenSections: [],
  };
}

// ─── Normalization ───
// Every stored value becomes a plain trimmed string (or a finite-length list
// of row objects with plain-string fields). Nothing executable, nothing
// oversized — the same caps as Hardness / UT (GOV). Missing fields fall back
// to the defaults so saved reports always load completely.

const MAX_FIELD = 4000;
const MAX_RICH = 20000;
const MAX_TUBES = 200;                    // abuse guard only — field use is ~52
const MAX_PHOTOS_PER_TUBE = 30;

function str(v: unknown, cap = MAX_FIELD): string {
  if (v === null || v === undefined) return "";
  return String(v).slice(0, cap);
}

// Whole-number cell: keep digits only (no sign, no decimals, no text).
function intStr(v: unknown): string {
  return String(v ?? "").replace(/[^0-9]/g, "").slice(0, 9);
}

// Decimal cell: keep digits and at most ONE decimal point ("1.2.3" → "1.23").
function decStr(v: unknown): string {
  const s = String(v ?? "").replace(/[^0-9.]/g, "");
  const first = s.indexOf(".");
  if (first === -1) return s.slice(0, 12);
  return (s.slice(0, first + 1) + s.slice(first + 1).replace(/\./g, "")).slice(0, 12);
}

function signOffEntryFrom(v: unknown): BorescopeSignOffEntry {
  const o = (v ?? {}) as Record<string, unknown>;
  return {
    name: str(o.name, 200),
    designation: str(o.designation, 200),
    date: str(o.date, 40),
  };
}

export function normalizeBorescopeFormState(raw: unknown): BorescopeFormState {
  const def = defaultBorescopeFormState();
  const o = (raw ?? {}) as Record<string, unknown>;

  const out: BorescopeFormState = {
    resultConclusion: str(o.resultConclusion, MAX_RICH),
    observation: str(o.observation, MAX_RICH),
    tubeDetails: { ...def.tubeDetails },
    instrument: { ...def.instrument },
    tubeLayoutPhotoId: str(o.tubeLayoutPhotoId, 60),
    signOff: {
      prepared: def.signOff.prepared,
      reviewed: def.signOff.reviewed,
      approved: def.signOff.approved,
    },
    tubes: [],
    hiddenSections: strList(o.hiddenSections, BORESCOPE_REMOVABLE_KEYS),
  };

  const tubeDetails = (o.tubeDetails ?? {}) as Record<string, unknown>;
  for (const f of BORESCOPE_TUBE_DETAIL_FIELDS) {
    const raw = str(tubeDetails[f.key], 300);
    // Numeric-only validation before anything is saved (client request):
    // tube counts are whole numbers; Tube Length is a bare decimal (the
    // "m" unit is presentation-only and never stored).
    out.tubeDetails[f.key] = BORESCOPE_TUBE_DETAIL_INT_KEYS.has(f.key)
      ? intStr(raw)
      : BORESCOPE_TUBE_DETAIL_DECIMAL_KEYS.has(f.key)
        ? decStr(raw)
        : raw;
  }
  const instrument = (o.instrument ?? {}) as Record<string, unknown>;
  for (const f of BORESCOPE_INSTRUMENT_FIELDS) {
    const raw = str(instrument[f.key], 300);
    // Instrument Length accepts decimals; the other cells stay free-text.
    out.instrument[f.key] = BORESCOPE_INSTRUMENT_DECIMAL_KEYS.has(f.key) ? decStr(raw) : raw;
  }

  if (o.signOff && typeof o.signOff === "object") {
    const so = o.signOff as Record<string, unknown>;
    out.signOff = {
      prepared: signOffEntryFrom(so.prepared),
      reviewed: signOffEntryFrom(so.reviewed),
      approved: signOffEntryFrom(so.approved),
    };
  }

  // 6 — tubes: ids kept stable, row/tube normalized, photo id lists deduped
  // and capped. An empty list falls back to the full 52-tube template.
  if (Array.isArray(o.tubes)) {
    for (const t of o.tubes.slice(0, MAX_TUBES)) {
      const tt = (t ?? {}) as Record<string, unknown>;
      const photos: string[] = [];
      if (Array.isArray(tt.photos)) {
        for (const p of tt.photos.slice(0, MAX_PHOTOS_PER_TUBE)) {
          const id = str(p, 60);
          if (id && !photos.includes(id)) photos.push(id);
        }
      }
      out.tubes.push({
        id: str(tt.id, 60) || newBorescopeRowId(),
        row: str(tt.row, 20),
        tube: str(tt.tube, 20),
        photos,
      });
    }
  }
  if (out.tubes.length === 0) {
    out.tubes = defaultBorescopeTubes();
  }

  return out;
}
