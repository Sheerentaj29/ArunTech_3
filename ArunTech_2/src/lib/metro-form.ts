// ─── Metro report shared form model ───
// One shape per report type (METRO_MPT / METRO_DPT / METRO_UT /
// METRO_WPQT), stored as JSON in MetroInspection.formState. This module
// is pure so both the browser bundle and the PDF renderer can use it.
//
// Selectable options follow accepted NDT practice and the reference
// documents (ASME Sec. V Art. 6/7, ASTM E165/E709/E1444, AWS D1.1,
// BS 4871 / BS 4872 Part 1). Every project-specific value stays a free
// text field; "Other" always unlocks a text input instead of forcing a
// fixed list onto the inspector.

export type MetroReportType = "METRO_MPT" | "METRO_DPT" | "METRO_UT" | "METRO_WPQT";

export const METRO_TYPES: MetroReportType[] = [
  "METRO_MPT",
  "METRO_DPT",
  "METRO_UT",
  "METRO_WPQT",
];

export const METRO_TYPE_LABELS: Record<MetroReportType, string> = {
  METRO_MPT: "Metro MPT",
  METRO_DPT: "Metro DPT",
  METRO_UT: "Metro UT",
  METRO_WPQT: "Metro WPQT",
};

// ─── Company header (single source of truth for all four Metro reports) ───
// The company name and address are IDENTICAL across MPT / DPT / UT / WPQT —
// only the report title changes. Used by the editor banner and the PDF
// generator (metro-report.ts imports these), so the editor, live preview
// (which renders the PDF) and the PDF export can never disagree.
export const METRO_COMPANY_NAME = "ARUNTECH INDUSTRIAL SERVICES PRIVATE LIMITED";
export const METRO_COMPANY_ADDRESS = "No.249, Second Main Road, East Avenue, Korattur, Chennai - 600 080";

// Full report titles shown in the company header band — one per Metro type.
// These mirror the headings passed to headerBlock() in metro-report.ts; keep
// them in sync so the editor banner and the PDF heading match exactly.
export const METRO_REPORT_TITLES: Record<MetroReportType, string> = {
  METRO_MPT: "MAGNETIC PARTICLE INSPECTION REPORT",
  METRO_DPT: "DYE PENETRANT INSPECTION REPORT",
  METRO_UT: "ULTRASONIC TEST REPORT",
  METRO_WPQT: "WELDING PERFORMANCE QUALIFICATION TEST",
};

// ─── Option sets (dropdowns; every list ends with an Other escape) ───

export const MPT_YOKE_TYPES = ["Electrical Magnet", "Permanent Magnet"];
export const MPT_MAGNETIC_MEDIUMS = [
  "Wet Particle Iron Spray",
  "Wet Particle (Visible)",
  "Wet Particle (Fluorescent)",
  "Dry Particle",
];
export const MPT_CONTRAST_MEDIUMS = [
  "N/A",
  "White Contrast Paint",
  "Black Contrast Paint",
];
// Type of Current — HWDC removed per client request (2026-12-17): it is no
// longer selectable for new entries. Reports saved before this change keep
// their stored "HWDC" value (displayed as a legacy value, never re-offered
// in the dropdown for new reports).
export const MPT_CURRENT_TYPES = ["AC", "DC"];
// Surface Condition — EXACTLY these presets per client request (2026-12-17).
// "Custom" is appended by the editor's FieldSelectCustom control (free-text
// input; the TYPED text is stored and printed). Legacy reports saved with
// the old options ("As Welded", "Ground", …) keep their stored value.
export const MPT_SURFACE_CONDITIONS = [
  "Rough Surface",
  "Smooth and Clean Surface",
  "Painted Surface",
];
export const MPT_DEMAGNETIZE = ["Yes", "No"];
export const MPT_SURFACE_TEMPERATURES = ["Normal", "Hot", "Cold"];
export const MPT_POLE_SPACINGS = ['2" to 8"'];
export const MPT_RESULTS = ["Accepted", "Rejected"];
export const WELD_TYPES = ["Butt Weld", "Fillet Weld"];
// Metro MOC options — the shared three-option MOC scheme: the two standard
// values plus "Custom" (appended by CellSelectCustom, which reveals an
// editable text input whose value is stored verbatim).
export const MOC_OPTIONS = ["Carbon Steel", "Stainless Steel"];

export const DPT_MATERIALS = ["Carbon Steel", "Mild Steel", "Stainless Steel"];
export const DPT_SURFACE_CONDITION_KEYS = [
  "Welded",
  "Brushed",
  "Cast",
  "Ground",
  "Forged",
  "Bent",
  "Rolled",
  "Machined",
  "Other",
] as const;
export const DPT_STAGE_KEYS = [
  "Before Weld",
  "After Weld",
  "Before PWHT",
  "After PWHT",
  "Other",
] as const;
export const YES_NO_NA = ["Yes", "No", "N/A"];

export const UT_PROBE_TYPES = ["Shear wave", "Longitudinal wave", "Straight beam (0°)"];
export const UT_PROBE_ANGLES = ["0°", "45°", "60°", "70°"];
export const UT_FREQUENCIES = ["2 Mhz", "2.25 Mhz", "4 Mhz", "5 Mhz", "10 Mhz"];
export const UT_PROBE_SIZES = ["8x9 mm", "8x10 mm", "10x10 mm", "6x6 mm"];
export const UT_COUPLANTS = ["Oil", "Water", "Glycerine", "Grease"];
export const UT_FLAW_SIZING = ["6 dB drop", "DAC curve", "Amplitude based"];

export const WPQT_WELD_PROCESSES = ["SMAW", "GTAW", "GMAW", "FCAW", "SAW"];
export const WPQT_ROD_OR_PLATE = ["Rod", "Plate"];
export const WPQT_JOINT_TYPES = ['"FILLET" Joint', '"BUTT" Joint'];
export const WPQT_POSITIONS = [
  "1F", "2F", "3F", "4F", "1G", "2G", "3G", "4G", "5G", "6G",
];

// ─── Row shapes ───

export interface MetroMptRow {
  id: string;
  strutId: string;
  partNo: string;
  description: string;
  type: string;
  moc: string;
  joint: string;
  meter: string;
  result: string;
  remarks: string;
  // Values for the report's custom (Add Column) columns, keyed by
  // MetroCustomColumn.id — see MetroMptState.customColumns.
  custom?: Record<string, string>;
}

export interface MetroDptRow {
  id: string;
  walerLevel: string;
  strutId: string;
  qty: string;
  description: string;
  type: string;
  moc: string;
  result: string;
  remarks: string;
  // Values for the report's custom (Add Column) columns, keyed by
  // MetroCustomColumn.id — see MetroDptState.customColumns.
  custom?: Record<string, string>;
}

export interface MetroUtProbe {
  id: string;
  probeType: string;
  probeAngle: string;
  frequency: string;
  size: string;
  probeNo: string;
  range: string;
  referenceDb: string;
  scanningDb: string;
}

/** A user-defined "Add Column" column in the Metro UT results table. */
export interface MetroCustomColumn {
  id: string;
  label: string;
}

export interface MetroUtRow {
  id: string;
  description: string;
  numberOfJoints: string;
  thickness: string;
  weldType: string;
  moc: string;
  totalMeter: string;
  result: string;
  // Values for the report's custom (Add Column) columns, keyed by
  // MetroCustomColumn.id — removed columns simply stop rendering; the
  // fixed UT columns and their data are untouched.
  custom?: Record<string, string>;
}

export interface MetroWpqtdDetail {
  id: string;
  description: string;
  details: string;
  range: string;
  // Values for the report's custom (Add Column) columns, keyed by
  // MetroCustomColumn.id — see MetroWpqtState.customColumns.
  custom?: Record<string, string>;
}

// ─── Sign-off cells (MPT / DPT two-column approval block) ───

export interface MetroSignOff {
  inspectedName: string;
  inspectedDate: string;
  approvedByHeading: string; // e.g. "Reviewed by <Client Name>" — auto from client
  approvedName: string;
  approvedDate: string;
}

// ─── Form-state shapes ───

export interface MetroMptState {
  clientLine1: string;
  clientLine2: string;
  yokeType: string;
  yokeTypeOther: string;
  typeOfInstrument: string;
  magneticMedium: string;
  magneticMediumOther: string;
  reportNo: string;
  instrumentSlNo: string;
  contrastMedium: string;
  contrastMediumOther: string;
  inspectionDate: string;
  developerMakeBatch: string;
  poleSpacing: string;
  poleSpacingOther: string;
  pageNo: string;
  typeOfCurrent: string;
  typeOfCurrentOther: string;
  surfaceCondition: string;
  surfaceConditionOther: string;
  itemDescription: string;
  demagnetize: string;
  surfaceTemperature: string;
  surfaceTemperatureOther: string;
  testProcedure: string;
  conclusion: string;
  signOff: MetroSignOff;
  rows: MetroMptRow[];
  // Removable examination-results columns (MPT/DPT only): keys of columns
  // hidden by the × icon in the form. Row data is never removed — the
  // hidden keys only affect rendering in form, preview and PDF.
  hiddenResultColumns: string[];
  // User-defined "Add Column" columns (results table). Order = column
  // order; values live in each row's `custom` map keyed by column id.
  customColumns: MetroCustomColumn[];
}

export interface MetroDptState {
  clientLine1: string;
  subContract: string;
  reportNo: string;
  date: string;
  cleanerMake: string;
  penetrantMake: string;
  developerMake: string;
  penetrantTime: string;
  developingTime: string;
  location: string;
  dateOfInspection: string;
  inspectionRequestNo: string;
  material: string;
  materialOther: string;
  surfaceCondition: Record<string, string>;
  acceptanceStandard: string;
  surfaceTemperature: string;
  weldTypeConfiguration: string;
  stage: Record<string, string>;
  stageOther: string;
  inspectedByHeading: string;
  approvedByHeading: string;
  inspectedName: string;
  approvedName: string;
  approvalDate: string;
  rows: MetroDptRow[];
  // Removable examination-results columns (MPT/DPT only) — see MetroMptState.
  hiddenResultColumns: string[];
  // User-defined "Add Column" columns (results table) — see MetroMptState.
  customColumns: MetroCustomColumn[];
  // Sections removed with the "Remove Section" control ("materialSelection",
  // "surfaceCondition", "stageOfExamination"). Data is never deleted — the
  // keys only stop rendering in the form, preview and PDF.
  hiddenSections: string[];
}

export interface MetroUtState {
  client: string;
  subContract: string;
  project: string;
  testReportNo: string;
  testDate: string;
  jobLocation: string;
  material: string;
  jobDescription: string;
  couplant: string;
  referenceDocuments: string;
  utProcedureNo: string;
  acceptanceStandard: string;
  ufd: {
    equipmentType: string;
    machineMake: string;
    model: string;
    machineSrNo: string;
    calibrationDueDate: string;
  };
  probes: MetroUtProbe[];
  scanning: {
    calibrationBlock: string;
    extentOfExamination: string;
    referenceLevel: string;
    surfaceCondition: string;
    flawSizingTechnique: string;
    flawSizingOther: string;
  };
  note: string;
  inspectedName: string;
  inspectedDate: string;
  /** Two-column sign-off (DPT/MPT reference format) — right column. */
  approvedByHeading: string;
  approvedName: string;
  approvedDate: string;
  rows: MetroUtRow[];
  // User-defined "Add Column" columns (UT results table). Order = column
  // order in the table; values live in each row's `custom` map.
  customColumns: MetroCustomColumn[];
  // Sections removed with the "Remove Section" control — see MetroDptState.
  hiddenSections: string[];
}

export interface MetroWpqtState {
  subContractorRef: string;
  reportNo: string;
  company: string;
  date: string;
  projectTitle: string;
  location: string;
  weldingProcedureSpecification: string;
  referenceNo: string;
  welderName: string;
  identification: string;
  dateAndPlaceOfTest: string;
  employer: string;
  codeTestingStandard: string;
  certPhotoId: string; // MetroPhoto id, category CERTIFICATE — exactly one
  weldDetails: MetroWpqtdDetail[];
  ndtTestTypeAndReportNo: string;
  ndtTestResult: string;
  dateOfIssue: string;
  issueLocation: string;
  validity: string;
  certificateStatement: string;
  acceptedDate: string;
  acceptedName: string;
  /** Two-column sign-off (DPT/MPT reference format) — left column. */
  inspectedByHeading: string;
  inspectedName: string;
  inspectedDate: string;
  acceptedByHeading: string;
  // User-defined "Add Column" columns (weld-details table) — see MetroMptState.
  customColumns: MetroCustomColumn[];
  // Sections removed with the "Remove Section" control — see MetroDptState.
  hiddenSections: string[];
}

export type MetroFormState =
  | MetroMptState
  | MetroDptState
  | MetroUtState
  | MetroWpqtState;

export const WPQT_WELD_DETAIL_ROWS = [
  "Welding Process",
  "Rod or Plate",
  "Joint Type",
  "Parent Material Specification / Group",
  "Filler Metal Specification / Group",
  "Test piece Thickness",
  "Welding position",
];

// ─── Defaults ───

function uid(): string {
  return `r_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function newId(): string {
  return uid();
}

export function emptyMptRow(): MetroMptRow {
  return {
    id: uid(), strutId: "", partNo: "", description: "", type: "",
    moc: "", joint: "", meter: "", result: "", remarks: "",
  };
}

export function emptyDptRow(): MetroDptRow {
  return {
    id: uid(), walerLevel: "", strutId: "", qty: "", description: "",
    type: "", moc: "", result: "", remarks: "",
  };
}

export function emptyUtProbe(): MetroUtProbe {
  return {
    id: uid(), probeType: "", probeAngle: "", frequency: "",
    size: "", probeNo: "", range: "", referenceDb: "", scanningDb: "",
  };
}

export function emptyUtRow(): MetroUtRow {
  return {
    id: uid(), description: "", numberOfJoints: "", thickness: "",
    weldType: "", moc: "", totalMeter: "", result: "",
  };
}

// Dropdown defaults (client request): every dropdown starts UNSELECTED —
// new reports show the "Select" placeholder until the employee picks a
// value; previously saved selections are never touched.
export function defaultMptState(): MetroMptState {
  return {
    clientLine1: "",
    clientLine2: "",
    yokeType: "",
    yokeTypeOther: "",
    typeOfInstrument: "MPT",
    magneticMedium: "",
    magneticMediumOther: "",
    reportNo: "",
    instrumentSlNo: "",
    contrastMedium: "",
    contrastMediumOther: "",
    inspectionDate: "",
    developerMakeBatch: "N/A",
    poleSpacing: "",
    poleSpacingOther: "",
    pageNo: "1",
    typeOfCurrent: "",
    typeOfCurrentOther: "",
    // Surface Condition starts UNSELECTED on new reports — the employee
    // picks one of the four options (Rough Surface / Smooth and Clean
    // Surface / Painted Surface / Custom). Legacy reports keep whatever
    // value was saved before the option list changed.
    surfaceCondition: "",
    surfaceConditionOther: "",
    itemDescription: "",
    demagnetize: "",
    surfaceTemperature: "",
    surfaceTemperatureOther: "",
    testProcedure: "ASME Sec.V",
    // Conclusion / Remarks — completely BLANK on new reports (client request
    // 2026-12-17): no prewritten default sentence. The inspector types their
    // own conclusion; saved text is preserved on edit / reopen and printed
    // in the report + PDF only when actually entered.
    conclusion: "",
    signOff: {
      inspectedName: "",
      inspectedDate: "",
      approvedByHeading: "",
      approvedName: "",
      approvedDate: "",
    },
    rows: [emptyMptRow()],
    hiddenResultColumns: [],
    customColumns: [],
  };
}

export function defaultDptState(): MetroDptState {
  return {
    clientLine1: "",
    subContract: "",
    reportNo: "",
    date: "",
    cleanerMake: "",
    penetrantMake: "",
    developerMake: "",
    // Penetrant / developing times are USER-ENTERED numbers (minutes) —
    // no hardcoded "10 MIN" prefill; the fixed "min" unit is rendered by
    // the field and the report, not stored in the value.
    penetrantTime: "",
    developingTime: "",
    location: "",
    dateOfInspection: "",
    inspectionRequestNo: "N/A",
    material: "",
    materialOther: "",
    surfaceCondition: Object.fromEntries(DPT_SURFACE_CONDITION_KEYS.map((k) => [k, "N/A"])),
    acceptanceStandard: "AWS.D 1.1",
    surfaceTemperature: "Normal",
    weldTypeConfiguration: "",
    stage: Object.fromEntries(DPT_STAGE_KEYS.map((k) => [k, "N/A"])),
    stageOther: "",
    inspectedByHeading: "Inspected & Reviewed by Arun Tech Industrial Services Pvt Ltd",
    approvedByHeading: "",
    inspectedName: "",
    approvedName: "",
    approvalDate: "",
    rows: [emptyDptRow()],
    hiddenResultColumns: [],
    customColumns: [],
    hiddenSections: [],
  };
}

export function defaultUtState(): MetroUtState {
  return {
    client: "",
    subContract: "",
    project: "",
    testReportNo: "",
    testDate: "",
    jobLocation: "",
    material: "Carbon Steel",
    jobDescription: "",
    couplant: "",
    referenceDocuments: "",
    utProcedureNo: "",
    acceptanceStandard: "AWS D1.1",
    ufd: {
      equipmentType: "A Scan Pulse Echo",
      machineMake: "",
      model: "",
      machineSrNo: "",
      calibrationDueDate: "",
    },
    probes: [emptyUtProbe()],
    scanning: {
      calibrationBlock: "",
      extentOfExamination: "100%",
      referenceLevel: "100% of DAC",
      surfaceCondition: "Clean & Smooth",
      flawSizingTechnique: "",
      flawSizingOther: "",
    },
    note: "No Reportable Indications Was Found.",
    inspectedName: "",
    inspectedDate: "",
    // Two-column sign-off (same format as Metro DPT / MPT): the right
    // "Reviewed by <client>" column carries its own name / date / heading
    // override (blank on legacy reports — the column simply renders empty).
    approvedByHeading: "",
    approvedName: "",
    approvedDate: "",
    rows: [emptyUtRow()],
    customColumns: [],
    hiddenSections: [],
  };
}

export function defaultWpqtState(): MetroWpqtState {
  return {
    subContractorRef: "",
    reportNo: "",
    company: "",
    date: "",
    projectTitle: "",
    location: "",
    weldingProcedureSpecification: "",
    referenceNo: "N/A",
    welderName: "",
    identification: "",
    dateAndPlaceOfTest: "",
    employer: "",
    codeTestingStandard: "BS 4871 Part:1 and BS 4872 Part:1",
    certPhotoId: "",
    weldDetails: WPQT_WELD_DETAIL_ROWS.map((d) => ({
      id: uid(), description: d, details: "", range: "",
    })),
    ndtTestTypeAndReportNo: "",
    ndtTestResult: "",
    dateOfIssue: "",
    issueLocation: "",
    validity: "Until This Project",
    certificateStatement:
      "The information provided in this certificate is accurate. The test weld was executed, prepared, and examined in compliance with the standards outlined in BS 4870, as well as the specifications and requirements specified by the client for this project.",
    acceptedDate: "",
    acceptedName: "",
    // Two-column sign-off (same format as Metro DPT / MPT): the LEFT
    // "Inspected by Arun Tech" column gets its own name / date fields
    // (blank on legacy reports); the right column keeps the existing
    // "Accepted by" signatory data.
    inspectedByHeading: "",
    inspectedName: "",
    inspectedDate: "",
    acceptedByHeading: "",
    customColumns: [],
    hiddenSections: [],
  };
}

// ─── WPQT certificate statement (client-driven, read-only) ───
// The declaration is a FIXED template; only the client name is interpolated
// from the actually selected client record (never hardcoded, never manually
// editable by the employee). When no client has been selected, an explicit
// indication is shown instead of an empty or incorrect client name. Used by
// the WPQT editor and the PDF generator (and therefore the live preview,
// which renders the exported PDF) — every surface shows the same statement.
export const WPQT_CERTIFICATE_TEMPLATE =
  "The information provided in this certificate is accurate. The test weld was executed, prepared, and examined in compliance with the standards outlined in BS 4870, as well as the specifications and requirements specified by the client for the [CLIENT NAME], specifically Chennai Metro Project Phase II.";

export const WPQT_NO_CLIENT_PLACEHOLDER = "[No client selected — select a client to populate the certificate]";

/** Returns the WPQT certificate statement with the given client name
 *  interpolated into the fixed declaration. An empty / missing client name
 *  yields a clear indication rather than an incorrect or blank declaration. */
export function wpqtCertificateStatement(clientName: string | null | undefined): string {
  const name = String(clientName ?? "").trim();
  return WPQT_CERTIFICATE_TEMPLATE.replace("[CLIENT NAME]", name || WPQT_NO_CLIENT_PLACEHOLDER);
}

export function defaultMetroFormState(type: MetroReportType): MetroFormState {
  switch (type) {
    case "METRO_MPT": return defaultMptState();
    case "METRO_DPT": return defaultDptState();
    case "METRO_UT": return defaultUtState();
    case "METRO_WPQT": return defaultWpqtState();
  }
}

/** Validate / normalize an incoming formState JSON (server-side safety). */
export function normalizeMetroFormState(type: string, raw: unknown): MetroFormState | null {
  if (!raw || typeof raw !== "object") return null;
  const base = defaultMetroFormState(type as MetroReportType);
  if (!base) return null;
  // Shallow-merge the submitted fields over the defaults; nested objects
  // (rows, tables, sign-off) are replaced only when they are valid arrays
  // / objects. Unknown keys are dropped by construction.
  const out: Record<string, unknown> = { ...(base as unknown as Record<string, unknown>) };
  const rec = raw as Record<string, unknown>;
  // Keep every row field, but sanitize the per-row custom (Add Column)
  // values map: string keys/values only (removed columns simply stop
  // rendering — the fixed row data is untouched).
  const sanitizeRow = (row: unknown): unknown => {
    if (!row || typeof row !== "object" || Array.isArray(row)) return row;
    const r = row as Record<string, unknown>;
    if (!("custom" in r)) return row;
    const cu = r.custom;
    if (!cu || typeof cu !== "object" || Array.isArray(cu)) return { ...r, custom: {} };
    const clean: Record<string, string> = {};
    for (const [ck, cv] of Object.entries(cu as Record<string, unknown>)) {
      if (typeof cv === "string") clean[ck.slice(0, 60)] = cv.slice(0, 5000);
    }
    return { ...r, custom: clean };
  };
  for (const [k, v] of Object.entries(rec)) {
    if (!(k in out)) continue;
    if (k === "hiddenResultColumns") {
      // Removable examination-results column keys (MPT/DPT only — the key
      // only exists in those state defaults). Keep valid string keys.
      if (Array.isArray(v)) {
        out[k] = v.filter((x): x is string => typeof x === "string").slice(0, 20);
      }
    } else if (k === "hiddenSections") {
      // Removed-section keys (DPT/UT/WPQT only — the key does not exist in
      // the MPT default). Same pattern as hiddenResultColumns: string keys
      // only, capped; the per-type whitelist is applied by readHiddenSections.
      if (Array.isArray(v)) {
        out[k] = v.filter((x): x is string => typeof x === "string").slice(0, 20);
      }
    } else if (k === "customColumns") {
      // User-defined Add Column columns (UT results table + MPT/DPT results
      // and WPQT weld-details tables — the key exists in those state
      // defaults). Keep well-formed {id,label}.
      if (Array.isArray(v)) {
        out[k] = v
          .filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x))
          .map((x) => ({ id: String(x.id ?? "").slice(0, 60), label: String(x.label ?? "").slice(0, 60) }))
          .filter((c) => c.id && c.label)
          .slice(0, 12);
      }
    } else if (k === "rows" || k === "probes" || k === "weldDetails") {
      if (Array.isArray(v)) out[k] = v.map(sanitizeRow);
    } else if (
      v && typeof v === "object" && !Array.isArray(v) &&
      out[k] && typeof out[k] === "object" && !Array.isArray(out[k])
    ) {
      // Object-valued fields (DPT surfaceCondition map, stage map, scanning,
      // ufd, signOff): shallow-merge the submitted object over the default.
      // Type-aware: Metro MPT's surfaceCondition is a plain STRING (the
      // selected option or the typed Custom value) — the old code force-
      // merged every "surfaceCondition" as an object and silently DESTROYED
      // the MPT value on every save.
      out[k] = { ...(out[k] as Record<string, unknown>), ...(v as Record<string, unknown>) };
    } else if (typeof v === "string" || typeof v === "number") {
      out[k] = typeof v === "string" ? v.slice(0, 5000) : v;
    }
  }
  return out as unknown as MetroFormState;
}

/** Safe accessor for formState rows arrays of a metro report. */
export function stateRows(state: unknown): Array<Record<string, string>> {
  if (!state || typeof state !== "object") return [];
  const rows = (state as Record<string, unknown>).rows;
  return Array.isArray(rows) ? (rows as Array<Record<string, string>>) : [];
}

/** Custom (Add Column) columns of a Metro UT report, sanitized. */
export function readUtCustomColumns(state: unknown): MetroCustomColumn[] {
  if (!state || typeof state !== "object") return [];
  const cols = (state as Record<string, unknown>).customColumns;
  if (!Array.isArray(cols)) return [];
  return cols
    .filter((c): c is MetroCustomColumn => !!c && typeof c === "object" && typeof c.id === "string" && typeof c.label === "string")
    .filter((c, i, a) => c.id && c.label && a.findIndex((x) => x.id === c.id) === i);
}

/** Custom (Add Column) columns of an MPT / DPT / WPQT report — same shape
 *  and sanitization as the UT list (readUtCustomColumns). */
export function readMetroCustomColumns(state: unknown): MetroCustomColumn[] {
  return readUtCustomColumns(state);
}

// ─── Optional sections ("Remove Section" / restore) ───────────────────
// Only these sections can be removed, per report type. Report Information,
// photographs and the sign-off / approval blocks are never removable.

export interface MetroSectionDef {
  /** formState.hiddenSections key. */
  key: string;
  /** Section name as shown in the form editor. */
  label: string;
}

export const METRO_REMOVABLE_SECTIONS: Record<string, readonly MetroSectionDef[]> = {
  METRO_MPT: [],
  METRO_DPT: [
    { key: "materialSelection", label: "Material Selection" },
    { key: "surfaceCondition", label: "Surface Condition" },
    { key: "stageOfExamination", label: "Stage of Examination" },
  ],
  METRO_UT: [
    { key: "referenceDocuments", label: "Reference Documents" },
    { key: "ufdDetails", label: "UFD Details" },
    { key: "testProbeDetails", label: "Test Probe Details" },
    { key: "scanningDetails", label: "Scanning Details" },
    { key: "testResults", label: "Test Results" },
  ],
  METRO_WPQT: [
    { key: "weldTestDetails", label: "Weld Test Details" },
    { key: "ndtDetails", label: "NDT Test and Report Details" },
    { key: "issueValidity", label: "Issue and Validity" },
    { key: "certificateStatement", label: "Certificate Statement" },
  ],
};

/** Hidden ("Remove Section") keys of a metro report, sanitized to the
 *  removable whitelist. When `reportType` is unknown, every whitelisted
 *  key is accepted (each key belongs to exactly one report type, so the
 *  union is still safe). */
export function readHiddenSections(state: unknown, reportType?: string): string[] {
  if (!state || typeof state !== "object") return [];
  const raw = (state as Record<string, unknown>).hiddenSections;
  if (!Array.isArray(raw)) return [];
  const allowed = new Set(
    (reportType && METRO_REMOVABLE_SECTIONS[reportType]
      ? METRO_REMOVABLE_SECTIONS[reportType]
      : Object.values(METRO_REMOVABLE_SECTIONS).flat()
    ).map((s) => s.key),
  );
  return raw
    .filter((k): k is string => typeof k === "string" && allowed.has(k))
    .filter((k, i, a) => a.indexOf(k) === i);
}

/**
 * The Report Header (Client / Report Number / Location) is the single
 * source of truth for these three values. Mirror them into the
 * corresponding per-type information fields — rendered read-only in the
 * form — so the form, preview and PDF always agree. Used by the form's
 * live sync, the preview render and the PDF generators; does nothing for
 * unknown report types.
 */
export function withMetroHeaderValues(
  reportType: string,
  state: Record<string, unknown>,
  header: { reportNumber: string; location: string; clientName: string; inspectionDate?: string },
): Record<string, unknown> {
  const out = { ...state };
  const no = String(header.reportNumber ?? "");
  const loc = String(header.location ?? "");
  const client = String(header.clientName ?? "");
  // Date synchronization (client request 2026-12-21): the Report Header's
  // "Inspection Date" is the single source of truth — "Inspection Date" and
  // "Date of Inspection" are the SAME date in every Metro report. The
  // per-type date fields are mirrors of the header value (rendered read-only
  // in the form), so the editor, the saved formState, the preview and the
  // PDF can never disagree. An empty header date leaves existing values
  // untouched (legacy reports keep their saved dates).
  const date = String(header.inspectionDate ?? "").slice(0, 10);
  switch (reportType) {
    case "METRO_MPT":
      // MPT has no separate location field — the preview/PDF read the
      // report header location directly.
      out.reportNo = no;
      out.clientLine1 = client;
      if (date) out.inspectionDate = date;
      break;
    case "METRO_DPT":
      out.reportNo = no;
      out.location = loc;
      out.clientLine1 = client;
      // DPT keeps BOTH its reference rows ("Date" and "Date of Inspection")
      // at their existing positions, synchronised to the header date.
      if (date) {
        out.date = date;
        out.dateOfInspection = date;
      }
      break;
    case "METRO_UT":
      out.testReportNo = no;
      out.jobLocation = loc;
      out.client = client;
      // UT's "Test Date" is the inspection date — same single source.
      if (date) out.testDate = date;
      break;
    case "METRO_WPQT":
      out.reportNo = no;
      out.location = loc;
      out.company = client;
      if (date) out.date = date;
      break;
    default:
      break;
  }
  return out;
}

export function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Penetrant / developing time (minutes) — INPUT normalization. Legacy
 * reports stored the combined string "10 MIN"; the user now types only
 * the number (the fixed "min" unit is rendered separately). Keeps digits
 * and at most one decimal point, strips everything else ("10 MIN" →
 * "10", "12.5 min" → "12.5"). Used when loading saved form state so the
 * editor always shows a clean number in the numeric-only field.
 */
export function normalizeMinutesInput(raw: string | number | null | undefined): string {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  // Already a clean number → keep as-is.
  if (/^\d+(\.\d+)?$/.test(s)) return s;
  // Legacy "10 MIN" / "12 min" / "10 MINUTES" → the numeric part only.
  const m = s.match(/\d+(?:\.\d+)?/);
  return m ? m[0] : "";
}

/**
 * Penetrant / developing time (minutes) — REPORT display. Renders the
 * stored number followed by the fixed unit: "10" → "10 min". Legacy
 * combined strings are normalized first; an empty value prints nothing;
 * anything unparseable prints as-is (never invents a value).
 */
export function minutesDisplay(raw: string | number | null | undefined): string {
  const n = normalizeMinutesInput(raw);
  return n ? `${n} min` : String(raw ?? "").trim();
}
