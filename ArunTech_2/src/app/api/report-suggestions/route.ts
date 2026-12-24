// GET /api/report-suggestions?field=<registry key>&q=<typed text>
//
// Smart-suggestion source for the report-details autocomplete. Returns the
// distinct previously-saved values of the requested field across the report
// types that store it — actual saved report data, never dummy values.
//
// De-duplication is case-insensitive and whitespace-trimmed ("asme sec v"
// and "ASME Sec V" are one suggestion; the most frequent original casing is
// shown). Results are ordered by how often a value was used, then
// alphabetically, limited to 8. `q` filters case-insensitively as a
// substring; an empty q returns the field's most common values.
//
// Matching priority: values that START with the typed characters are ranked
// above values that merely contain them, so typing "A" first offers the
// saved values beginning with "A" ("matching text" values follow).
//
// Rich-text narrative fields store their content as "RT1:" + JSON — such
// values (and multi-line / very long narratives) are never offered as
// suggestions; suggestions are for single-line, frequently reused text.
//
// A small in-memory TTL cache keeps the generic `auto` pool (queried on
// every keystroke across the app) from re-scanning the database on each
// request. It is per server process and expires quickly, so newly saved
// values appear within seconds.

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { SUGGESTION_FIELDS, isSuggestionField } from "@/lib/domain/report-suggestion-fields";

const LIMIT = 8;
const CACHE_TTL_MS = 15_000;
const MAX_VALUE_LEN = 500;

const suggestionCache = new Map<string, { at: number; body: Record<string, unknown> }>();

function cachedGet(key: string): Record<string, unknown> | null {
  const hit = suggestionCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    suggestionCache.delete(key);
    return null;
  }
  return hit.body;
}

function cachePut(key: string, body: Record<string, unknown>) {
  // Bound the cache — clear it entirely rather than growing without limit.
  if (suggestionCache.size > 500) suggestionCache.clear();
  suggestionCache.set(key, { at: Date.now(), body });
}

export async function GET(req: NextRequest) {
  const session = await getSession(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const params = req.nextUrl.searchParams;
  const fieldKey = params.get("field") ?? "";
  const q = (params.get("q") ?? "").trim().toLowerCase();
  if (!isSuggestionField(fieldKey)) {
    return NextResponse.json({ error: `Unknown suggestion field '${fieldKey}'` }, { status: 400 });
  }

  const cacheKey = `${fieldKey}|${q}`;
  const cached = cachedGet(cacheKey);
  if (cached) return NextResponse.json(cached);

  const counts = new Map<string, { display: string; count: number }>();
  const add = (raw: unknown) => {
    if (typeof raw !== "string") return;
    const v = raw.trim();
    if (!v) return;
    // Never suggest rich-text payloads, multi-line narratives or very long
    // free text — suggestions target single-line reusable values.
    if (v.startsWith("RT1:") || v.includes("\n") || v.length > MAX_VALUE_LEN) return;
    const key = v.toLowerCase();
    const hit = counts.get(key);
    if (hit) hit.count += 1;
    else counts.set(key, { display: v, count: 1 });
  };

  for (const src of SUGGESTION_FIELDS[fieldKey].sources) {
    try {
      let sql: string;
      if (src.jsonPath) {
        const je = `json_extract("${src.table}"."${src.column}", '${src.jsonPath}')`;
        sql = `SELECT ${je} AS v FROM "${src.table}" WHERE ${je} IS NOT NULL LIMIT 2000`;
      } else {
        sql = `SELECT "${src.column}" AS v FROM "${src.table}" WHERE "${src.column}" IS NOT NULL LIMIT 2000`;
      }
      const rows = (await db.$queryRawUnsafe(sql)) as Array<{ v: unknown }>;
      for (const r of rows ?? []) add(r.v);
    } catch {
      // A missing table/column or an unavailable JSON function on one
      // source must never break the whole suggestion lookup — skip it.
    }
  }

  const filtered = Array.from(counts.values()).filter((s) => !q || s.display.toLowerCase().includes(q));
  type CountEntry = { display: string; count: number };
  const startsWithFirst = (a: CountEntry, b: CountEntry) =>
    Number(b.display.toLowerCase().startsWith(q)) - Number(a.display.toLowerCase().startsWith(q));
  const byFrequency = (a: CountEntry, b: CountEntry) => b.count - a.count || a.display.localeCompare(b.display);

  let suggestions = filtered
    .slice()
    .sort((a, b) => startsWithFirst(a, b) || byFrequency(a, b))
    .slice(0, LIMIT)
    .map((s) => s.display);

  if (suggestions.length === 0 && q) {
    suggestions = Array.from(counts.values())
      .sort(byFrequency)
      .slice(0, LIMIT)
      .map((s) => s.display);
  }

  const body: Record<string, unknown> = {
    field: fieldKey,
    label: SUGGESTION_FIELDS[fieldKey].label,
    suggestions,
  };
  cachePut(cacheKey, body);
  return NextResponse.json(body);
}
