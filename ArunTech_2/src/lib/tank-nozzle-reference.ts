// ─── Tank RLA — Nozzle nominal wall thickness reference charts ───
// Transcribed EXACTLY from the client's TWO supplied reference screenshots
// (the only reference material for this lookup — nothing else is used):
//
//   1. CARBON STEEL — "Steel Pipe Dimensions Chart ANSI B36.10 & 36.19"
//      (OCTAL). NPS 1/8 … 48 with the schedule columns
//      5s / 10s / 10 / 20 / 30 / 40s / STD / 40 / 60 / 80s / XS / 80 /
//      100 / 120 / 140 / 160 / XXS. A blank chart cell means the
//      combination does not exist on the chart and is NEVER offered.
//   2. STAINLESS STEEL — stainless pipe schedule chart with the schedule
//      columns 5S / 10S / 40S / 80S / 160S / XXS and Nominal Bore 3 … 600
//      mm (1/8 … 24 inch). Values are the stainless chart's own — they are
//      NOT interchangeable with the carbon-steel chart (several cells
//      differ, e.g. 1/2" 80S = 3.75 vs 3.73, DN65 XXS = 14.2 vs 14.02,
//      14" 40S/80S = 11.13/19.05 vs the dimension-schedule values).
//
// The applicable chart is chosen by the tank's MOC (Tank Technical Data):
// Carbon Steel → chart 1, Stainless Steel → chart 2. When the stored MOC
// is a legacy free-text value, "stainless" anywhere in the string selects
// the stainless chart, anything else the carbon-steel chart (tanks are
// predominantly carbon steel — same default the module already applies).
// Lookup is case-insensitive and tolerates stored "SCH 40"-style keys so
// previously saved rows keep resolving.

export interface TankNozzleCsRow {
  nps: string;
  dn: string;
  odMm: string;
  schedules: Record<string, string>;
}

export interface TankNozzleSsRow {
  nominalBoreMm: string;
  inch: string;
  odMm: string;
  schedules: Record<string, string>;
}

/** Carbon-steel schedule labels in the chart's own column order. */
export const TANK_NOZZLE_CS_SCHEDULES = [
  "5s", "10s", "10", "20", "30", "40s", "STD", "40", "60",
  "80s", "XS", "80", "100", "120", "140", "160", "XXS",
] as const;

/** Stainless-steel schedule labels in the chart's own column order. */
export const TANK_NOZZLE_SS_SCHEDULES = [
  "5S", "10S", "40S", "80S", "160S", "XXS",
] as const;

const CS = (
  nps: string, dn: string, odMm: string, schedules: Record<string, string>,
): TankNozzleCsRow => ({ nps, dn, odMm, schedules });

const SS = (
  nominalBoreMm: string, inch: string, odMm: string, schedules: Record<string, string>,
): TankNozzleSsRow => ({ nominalBoreMm, inch, odMm, schedules });

// ─── Chart 1 — CARBON STEEL (ANSI B36.10 & 36.19) ───
// Every cell below is read from the supplied screenshot; blank cells are
// omitted (the combination is unavailable on the chart).
export const TANK_NOZZLE_CS_ROWS: TankNozzleCsRow[] = [
  CS("1/8", "6", "10.3", { "10s": "1.24", "40s": "1.73", "STD": "1.73", "40": "1.73", "80s": "2.41", "XS": "2.41", "80": "2.41" }),
  CS("1/4", "8", "13.7", { "10s": "1.65", "40s": "2.24", "STD": "2.24", "40": "2.24", "80s": "3.02", "XS": "3.02", "80": "3.02" }),
  CS("3/8", "10", "17.1", { "10s": "1.65", "40s": "2.31", "STD": "2.31", "40": "2.31", "80s": "3.20", "XS": "3.20", "80": "3.20" }),
  CS("1/2", "15", "21.3", { "5s": "1.65", "10s": "2.11", "40s": "2.77", "STD": "2.77", "40": "2.77", "80s": "3.73", "XS": "3.73", "80": "3.73", "160": "4.78", "XXS": "7.47" }),
  CS("3/4", "20", "26.7", { "5s": "1.65", "10s": "2.11", "40s": "2.87", "STD": "2.87", "40": "2.87", "80s": "3.91", "XS": "3.91", "80": "3.91", "160": "5.56", "XXS": "7.82" }),
  CS("1", "25", "33.4", { "5s": "1.65", "10s": "2.77", "40s": "3.38", "STD": "3.38", "40": "3.38", "80s": "4.55", "XS": "4.55", "80": "4.55", "160": "6.35", "XXS": "9.09" }),
  CS("1 1/4", "32", "42.2", { "5s": "1.65", "10s": "2.77", "40s": "3.56", "STD": "3.56", "40": "3.56", "80s": "4.85", "XS": "4.85", "80": "4.85", "160": "6.35", "XXS": "9.70" }),
  CS("1 1/2", "40", "48.3", { "5s": "1.65", "10s": "2.77", "40s": "3.68", "STD": "3.68", "40": "3.68", "80s": "5.08", "XS": "5.08", "80": "5.08", "160": "7.14", "XXS": "10.15" }),
  CS("2", "50", "60.3", { "5s": "1.65", "10s": "2.77", "40s": "3.91", "STD": "3.91", "40": "3.91", "80s": "5.54", "XS": "5.54", "80": "5.54", "160": "8.74", "XXS": "11.07" }),
  CS("2 1/2", "65", "73", { "5s": "2.11", "10s": "3.05", "40s": "5.16", "STD": "5.16", "40": "5.16", "80s": "7.01", "XS": "7.01", "80": "7.01", "160": "9.53", "XXS": "14.02" }),
  CS("3", "80", "88.9", { "5s": "2.11", "10s": "3.05", "40s": "5.49", "STD": "5.49", "40": "5.49", "80s": "7.62", "XS": "7.62", "80": "7.62", "160": "11.13", "XXS": "15.24" }),
  CS("3 1/2", "90", "101.6", { "5s": "2.11", "10s": "3.05", "40s": "5.74", "STD": "5.74", "40": "5.74", "80s": "8.08", "XS": "8.08", "80": "8.08" }),
  CS("4", "100", "114.3", { "5s": "2.11", "10s": "3.05", "40s": "6.02", "STD": "6.02", "40": "6.02", "80s": "8.56", "XS": "8.56", "80": "8.56", "120": "11.13", "160": "13.49", "XXS": "17.12" }),
  CS("5", "125", "141.3", { "5s": "2.77", "10s": "3.40", "40s": "6.55", "STD": "6.55", "40": "6.55", "80s": "9.53", "XS": "9.53", "80": "9.53", "120": "12.70", "160": "15.88", "XXS": "19.05" }),
  CS("6", "150", "168.3", { "5s": "2.77", "10s": "3.40", "40s": "7.11", "STD": "7.11", "40": "7.11", "80s": "10.97", "XS": "10.97", "80": "10.97", "120": "14.27", "160": "18.26", "XXS": "21.95" }),
  CS("8", "200", "219.1", { "5s": "2.77", "10s": "3.76", "20": "6.35", "30": "7.04", "40s": "8.18", "STD": "8.18", "40": "8.18", "60": "10.31", "80s": "12.70", "XS": "12.70", "80": "12.70", "100": "15.09", "120": "18.26", "140": "20.62", "160": "23.01", "XXS": "22.23" }),
  CS("10", "250", "273.1", { "5s": "3.40", "10s": "4.19", "20": "6.35", "30": "7.80", "40s": "9.27", "STD": "9.27", "40": "9.27", "60": "12.70", "80s": "12.70", "XS": "12.70", "80": "15.09", "100": "18.26", "120": "21.44", "140": "25.40", "160": "28.58", "XXS": "25.40" }),
  CS("12", "300", "323.9", { "5s": "3.96", "10s": "4.57", "20": "6.35", "30": "8.38", "40s": "9.53", "STD": "9.53", "40": "10.31", "60": "14.27", "80s": "12.70", "XS": "12.70", "80": "17.48", "100": "21.44", "120": "25.40", "140": "28.58", "160": "33.32", "XXS": "25.40" }),
  CS("14", "350", "355.6", { "5s": "3.96", "10s": "4.78", "10": "6.35", "20": "7.92", "30": "9.53", "40s": "9.53", "STD": "9.53", "40": "11.13", "60": "15.09", "80s": "12.70", "XS": "12.70", "80": "19.05", "100": "23.83", "120": "27.79", "140": "31.75", "160": "35.71" }),
  CS("16", "400", "406.4", { "5s": "4.19", "10s": "4.78", "10": "6.35", "20": "7.92", "30": "9.53", "40s": "9.53", "STD": "9.53", "40": "12.70", "60": "16.66", "80s": "12.70", "XS": "12.70", "80": "21.44", "100": "26.19", "120": "30.96", "140": "36.53", "160": "40.49" }),
  CS("18", "450", "457.2", { "5s": "4.19", "10s": "4.78", "10": "6.35", "20": "7.92", "30": "11.13", "40s": "9.53", "STD": "9.53", "40": "14.27", "60": "19.05", "80s": "12.70", "XS": "12.70", "80": "23.83", "100": "29.36", "120": "34.93", "140": "39.67", "160": "45.24" }),
  CS("20", "500", "508", { "5s": "4.78", "10s": "5.54", "10": "6.35", "20": "9.53", "30": "12.70", "40s": "9.53", "STD": "9.53", "40": "15.09", "60": "20.62", "80s": "12.70", "XS": "12.70", "80": "26.19", "100": "32.54", "120": "38.10", "140": "44.45", "160": "50.01" }),
  CS("22", "", "559", { "5s": "4.78", "10s": "5.54", "10": "6.35", "20": "9.53", "30": "12.70", "STD": "9.53", "60": "22.23", "XS": "12.70", "80": "28.58", "100": "34.93", "120": "41.28", "140": "47.63", "160": "53.98" }),
  CS("24", "600", "610", { "5s": "5.54", "10s": "6.35", "10": "6.35", "20": "9.53", "30": "12.70", "40s": "9.53", "STD": "9.53", "40": "17.48", "60": "24.61", "80s": "12.70", "XS": "12.70", "80": "30.96", "100": "38.89", "120": "46.02", "140": "52.37", "160": "59.54" }),
  CS("26", "", "660", { "10": "7.92", "20": "12.70", "STD": "9.53", "XS": "12.70" }),
  CS("28", "", "711", { "10": "7.92", "20": "12.70", "30": "15.88", "STD": "9.53", "XS": "12.70" }),
  CS("30", "", "762", { "5s": "6.35", "10s": "7.92", "10": "7.92", "20": "12.70", "30": "15.88", "STD": "9.53", "XS": "12.70" }),
  CS("32", "", "813", { "10": "7.92", "20": "12.70", "30": "15.88", "STD": "9.53", "40": "17.48", "XS": "12.70" }),
  CS("34", "", "864", { "10": "7.92", "20": "12.70", "30": "15.88", "STD": "9.53", "40": "17.48", "XS": "12.70" }),
  CS("36", "", "914", { "10": "7.92", "20": "12.70", "30": "15.88", "STD": "9.53", "40": "19.05", "XS": "12.70" }),
  CS("38", "", "965", { "STD": "9.53", "XS": "12.70" }),
  CS("40", "", "1016", { "STD": "9.53", "40": "12.70" }),
  CS("42", "", "1067", { "20": "12.70", "30": "15.88", "STD": "9.53", "40": "19.05", "XS": "12.70" }),
  CS("44", "", "1118", { "STD": "9.53", "XS": "12.70" }),
  CS("46", "", "1168", { "STD": "9.53", "XS": "12.70" }),
  CS("48", "", "1219", { "STD": "9.53", "XS": "12.70" }),
];

// ─── Chart 2 — STAINLESS STEEL ───
// Wt (mm) column of the supplied screenshot, schedule columns
// 5S / 10S / 40S / 80S / 160S / XXS. A dash on the chart → omitted.
export const TANK_NOZZLE_SS_ROWS: TankNozzleSsRow[] = [
  SS("3", "1/8", "10.3", { "5S": "1.24", "10S": "1.24", "40S": "1.73", "80S": "2.41" }),
  SS("6", "1/4", "13.7", { "5S": "1.24", "10S": "1.65", "40S": "2.24", "80S": "3.02" }),
  SS("10", "3/8", "17.1", { "5S": "1.24", "10S": "1.65", "40S": "2.31", "80S": "3.20" }),
  SS("15", "1/2", "21.3", { "5S": "1.65", "10S": "2.11", "40S": "2.77", "80S": "3.75", "160S": "4.75", "XXS": "7.47" }),
  SS("20", "3/4", "26.7", { "5S": "1.65", "10S": "2.11", "40S": "2.87", "80S": "3.91", "160S": "5.54", "XXS": "7.82" }),
  SS("25", "1", "33.4", { "5S": "1.65", "10S": "2.11", "40S": "3.38", "80S": "4.55", "160S": "6.35", "XXS": "9.09" }),
  SS("32", "1 1/4", "42.2", { "5S": "1.65", "10S": "2.77", "40S": "3.56", "80S": "4.85", "160S": "6.35", "XXS": "9.70" }),
  SS("40", "1 1/2", "48.3", { "5S": "1.65", "10S": "2.77", "40S": "3.68", "80S": "5.08", "160S": "7.14", "XXS": "10.16" }),
  SS("50", "2", "60.3", { "5S": "1.65", "10S": "2.77", "40S": "3.91", "80S": "5.54", "160S": "8.74", "XXS": "11.07" }),
  SS("65", "2 1/2", "73", { "5S": "2.11", "10S": "3.05", "40S": "5.16", "80S": "7.01", "160S": "9.53", "XXS": "14.2" }),
  SS("80", "3", "88.9", { "5S": "2.11", "10S": "3.05", "40S": "5.49", "80S": "7.62", "160S": "11.1", "XXS": "15.24" }),
  SS("100", "4", "114.3", { "5S": "2.11", "10S": "3.05", "40S": "6.02", "80S": "8.56", "160S": "13.49", "XXS": "17.12" }),
  SS("125", "5", "141.3", { "5S": "2.77", "10S": "3.40", "40S": "6.55", "80S": "9.53", "160S": "15.88", "XXS": "19.05" }),
  SS("150", "6", "168.3", { "5S": "2.77", "10S": "3.40", "40S": "7.11", "80S": "10.97", "160S": "18.2", "XXS": "21.95" }),
  SS("200", "8", "219.1", { "5S": "2.77", "10S": "3.76", "40S": "8.18", "80S": "12.7", "160S": "23.0", "XXS": "22.23" }),
  SS("250", "10", "273.1", { "5S": "3.40", "10S": "4.19", "40S": "9.27", "80S": "12.7", "160S": "28.6", "XXS": "25.40" }),
  SS("300", "12", "323.9", { "5S": "3.96", "10S": "4.57", "40S": "9.52", "80S": "12.7", "160S": "33.32", "XXS": "25.40" }),
  SS("350", "14", "355.6", { "5S": "3.96", "10S": "4.78", "40S": "11.13", "80S": "19.05", "160S": "35.71" }),
  SS("400", "16", "406.4", { "5S": "4.19", "10S": "4.78", "40S": "12.7", "80S": "21.41", "160S": "40.46" }),
  SS("450", "18", "457.2", { "5S": "4.19", "10S": "4.78", "40S": "14.27", "80S": "23.8", "160S": "45.71" }),
  SS("500", "20", "508", { "5S": "4.78", "10S": "5.54", "40S": "15.09", "80S": "26.19", "160S": "49.99" }),
  SS("600", "24", "609.6", { "5S": "5.54", "10S": "6.35", "40S": "17.48", "80S": "30.96", "160S": "59.54" }),
];

export type TankNozzleChartKind = "CARBON_STEEL" | "STAINLESS_STEEL";

/** Which chart applies for a stored MOC string. Legacy free-text MOCs with
    "stainless" (any case) select the stainless chart; everything else —
    including blank — selects carbon steel (the tank default). */
export function tankNozzleChartForMoc(moc: string | null | undefined): TankNozzleChartKind {
  return /stainless/i.test(String(moc ?? "")) ? "STAINLESS_STEEL" : "CARBON_STEEL";
}

/** Canonical schedule key — case-insensitive, tolerates a stored
    "SCH 40"-style prefix (chart label "40" ⇔ stored "SCH 40"). Both the
    stored value AND the dataset keys are normalised, so "40S"/"40s" match. */
function schedKey(schedule: string): string {
  return String(schedule ?? "").trim().replace(/^sch\s+/i, "").toUpperCase();
}

function csRow(nps: string): TankNozzleCsRow | undefined {
  const key = String(nps ?? "").trim();
  return TANK_NOZZLE_CS_ROWS.find((r) => r.nps === key);
}

function ssRow(size: string): TankNozzleSsRow | undefined {
  const key = String(size ?? "").trim();
  return TANK_NOZZLE_SS_ROWS.find((r) => r.inch === key || r.nominalBoreMm === key);
}

/** Case-insensitive chart-cell read for a transcribed row. */
function cellWt(
  schedules: Record<string, string>,
  key: string,
): string | null {
  for (const [k, v] of Object.entries(schedules)) {
    if (k.toUpperCase() === key) return v;
  }
  return null;
}

/** Size dropdown labels for the applicable chart, in chart order. */
export function tankNozzleSizeOptions(moc: string | null | undefined): string[] {
  return tankNozzleChartForMoc(moc) === "STAINLESS_STEEL"
    ? TANK_NOZZLE_SS_ROWS.map((r) => r.inch)
    : TANK_NOZZLE_CS_ROWS.map((r) => r.nps);
}

/** Schedule labels AVAILABLE for a size on the applicable chart (chart
    column order). Empty when the size itself is not on the chart. */
export function tankNozzleSchedulesFor(moc: string | null | undefined, size: string): string[] {
  const kind = tankNozzleChartForMoc(moc);
  if (kind === "STAINLESS_STEEL") {
    const row = ssRow(size);
    if (!row) return [];
    return TANK_NOZZLE_SS_SCHEDULES.filter((s) => row.schedules[s] !== undefined);
  }
  const row = csRow(size);
  if (!row) return [];
  return TANK_NOZZLE_CS_SCHEDULES.filter((s) => row.schedules[s] !== undefined);
}


/** Nominal wall thickness (mm) for MOC + size + schedule — the exact chart
    cell, or null when the size/schedule combination is not on the chart
    (the caller shows an explicit "not on chart" indication instead). */
export function tankNozzleNominalFromChart(
  moc: string | null | undefined,
  size: string,
  schedule: string,
): string | null {
  const kind = tankNozzleChartForMoc(moc);
  const key = schedKey(schedule);
  if (!key) return null;
  if (kind === "STAINLESS_STEEL") {
    const row = ssRow(size);
    return row ? cellWt(row.schedules, key) : null;
  }
  const row = csRow(size);
  return row ? cellWt(row.schedules, key) : null;
}

/** True when the stored size + schedule combination exists on the chart for
    the MOC (blank/Custom inputs stay valid). */
export function tankNozzleComboIsValid(
  moc: string | null | undefined,
  size: string,
  schedule: string,
): boolean {
  const s = String(size ?? "").trim();
  const sc = String(schedule ?? "").trim();
  if (!s || !sc) return true;
  return tankNozzleNominalFromChart(moc, s, sc) !== null;
}
