"use client";

// ─── Global smart auto-suggestions (delegated) ───────────────────────────
// ONE client component, mounted once in the root layout, that gives EVERY
// suitable text field in the whole application smart suggestions from
// previously saved report data — no per-form wiring needed.
//
// How it works: document-level focusin/input/keydown listeners watch the
// fields the user is typing in. Eligible fields (single-line text inputs
// and short single-paragraph textareas — table text fields, headings, key
// fields, component/equipment names, descriptions …) query the generic
// `auto` pool of /api/report-suggestions, which reads ONLY real saved
// values from the database (all report modules, all report types), so
// suggestions persist across logout, refresh and reopening the app.
//
// Deliberately NOT eligible (so suggestions can never interfere):
//   - numeric / date / time / e-mail / password / hidden inputs and any
//     field marked inputMode="numeric"|"decimal" (calculation fields)
//   - readOnly, disabled and auto-calculated fields
//   - fixed dropdowns / command palette inputs (cmdk)
//   - rich-text editors (they have their own toolbar)
//   - fields already wrapped in the per-field <SuggestInput>
//     (marked data-suggest-host="1") and anything marked data-no-suggest
//
// Selecting a suggestion fills ONLY that field (via the native value
// setter + a bubbling `input` event, so React controlled state updates
// exactly as if the user had typed it). Typing a completely new value is
// always possible — suggestions merely appear alongside.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiFetch } from "@/lib/api-client";

const FETCH_DEBOUNCE_MS = 220;
const CACHE_TTL_MS = 15_000;
const MAX_TEXTAREA_LEN = 200;
const MAX_ITEMS = 8;

/** Column-name patterns that indicate numeric/calculation data — never
    suggest for those even when they render as type="text". */
const NUMERIC_FIELD_RE =
  /(^|[-_.])(qty|quantity|reading|thickness|pressure|temperature|count|total|amount|percent|duration|flowrate|flow|speed|rpm|voltage|current|date|time)([-_.0-9]|$)/i;

const SUGGESTABLE_INPUT_TYPES = new Set(["text", "search", ""]);

type ActiveField = HTMLInputElement | HTMLTextAreaElement;

function isSuggestable(el: EventTarget | null): el is ActiveField {
  if (!(el instanceof HTMLElement)) return false;
  if (el.tagName === "INPUT") {
    const input = el as HTMLInputElement;
    const type = (input.type || "text").toLowerCase();
    if (!SUGGESTABLE_INPUT_TYPES.has(type)) return false;
  } else if (el.tagName !== "TEXTAREA") {
    return false;
  }
  const field = el as ActiveField;
  if (field.readOnly || field.disabled || field.getAttribute("aria-readonly") === "true") return false;
  if (field.inputMode === "numeric" || field.inputMode === "decimal") return false;
  if (NUMERIC_FIELD_RE.test(`${field.name ?? ""} ${field.id ?? ""}`)) return false;
  // Skip fields that already have their own suggestion dropdown (per-field
  // SuggestInput), the command palette, rich-text editors and opt-outs.
  if (field.closest("[data-suggest-host], [data-no-suggest], [cmdk-input], [contenteditable='true']")) return false;
  return true;
}

/** Multi-line textareas only get suggestions while they hold a short,
    single-paragraph value (typical heading / table-cell / key-field use).
    Long narratives never trigger the dropdown, so it can never clobber
    paragraph content. */
function fieldCurrentlyEligible(field: ActiveField): boolean {
  const value = field.value ?? "";
  if (field.tagName === "TEXTAREA") {
    if (value.includes("\n") || value.length > MAX_TEXTAREA_LEN) return false;
  }
  return true;
}

/** React-safe value assignment: the native setter bypasses React's value
    tracker, and the bubbling `input` event lets React's onChange (and any
    other listeners — autosave, validation) fire exactly as on typing. */
function setFieldValue(field: ActiveField, value: string) {
  const proto = field.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (setter) setter.call(field, value);
  else field.value = value;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
}

export function GlobalAutoSuggest() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<string[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [pos, setPos] = useState<{ left: number; top: number; width: number } | null>(null);

  const activeRef = useRef<ActiveField | null>(null);
  const openRef = useRef(false);
  const itemsRef = useRef<string[]>([]);
  const activeIdxRef = useRef(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);
  const cacheRef = useRef(new Map<string, { at: number; items: string[] }>());
  const lastPickedRef = useRef<string | null>(null);

  const setDropdown = (o: boolean, nextItems?: string[]) => {
    if (nextItems) {
      itemsRef.current = nextItems;
      setItems(nextItems);
      activeIdxRef.current = 0;
      setActiveIdx(0);
    }
    openRef.current = o;
    setOpen(o);
    if (!o) setPos(null);
  };

  const positionAt = (field: ActiveField) => {
    const rect = field.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      setDropdown(false);
      return;
    }
    const width = Math.min(Math.max(rect.width, 240), 480);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.max(8, Math.min(rect.left, vw - width - 8));
    let top = rect.bottom + 4;
    if (top + 190 > vh) top = Math.max(8, rect.top - 190);
    setPos({ left, top, width });
  };

  const fetchFor = (field: ActiveField, rawQ: string) => {
    const q = rawQ.trim();
    const cache = cacheRef.current;
    const hit = cache.get(q);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      if (hit.items.length > 0) {
        positionAt(field);
        setDropdown(true, hit.items);
      } else {
        setDropdown(false);
      }
      return;
    }
    const seq = ++seqRef.current;
    apiFetch<{ suggestions?: string[] }>(
      `/api/report-suggestions?field=auto&q=${encodeURIComponent(q)}`,
    )
      .then((r) => {
        // Stale response or the field moved on / became ineligible meanwhile.
        if (seq !== seqRef.current || activeRef.current !== field || !field.isConnected) return;
        const list = (r.suggestions ?? []).slice(0, MAX_ITEMS);
        cache.set(q, { at: Date.now(), items: list });
        if (cache.size > 300) cache.clear();
        if (list.length === 0 || !fieldCurrentlyEligible(field)) {
          setDropdown(false);
          return;
        }
        positionAt(field);
        setDropdown(true, list);
      })
      .catch(() => {
        if (seq === seqRef.current) setDropdown(false);
      });
  };

  const scheduleFetch = (field: ActiveField, value: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (activeRef.current === field && field.isConnected && fieldCurrentlyEligible(field)) {
        fetchFor(field, value);
      }
    }, FETCH_DEBOUNCE_MS);
  };

  const pick = (value: string) => {
    const field = activeRef.current;
    if (!field) return;
    lastPickedRef.current = value;
    setFieldValue(field, value);
    setDropdown(false);
    field.focus();
  };

  useEffect(() => {
    const close = () => setDropdown(false);

    const onFocusIn = (e: FocusEvent) => {
      const el = e.target;
      if (isSuggestable(el)) {
        activeRef.current = el;
        // Do not open on plain focus — suggestions appear while typing.
      } else if (activeRef.current && el !== activeRef.current) {
        // Focus moved to another control (buttons, toolbar, dropdown…).
        if (!(el instanceof Node && dropdownContains(el))) {
          activeRef.current = null;
          close();
        }
      }
    };

    // The dropdown list is rendered in a portal — keep track of it so
    // clicks inside it never count as "focus left the field".
    let listEl: HTMLElement | null = null;
    const dropdownContains = (node: Node) => !!listEl && listEl.contains(node);

    const onInput = (e: Event) => {
      const el = e.target;
      if (!isSuggestable(el) || el !== activeRef.current) return;
      const field = el;
      if (!fieldCurrentlyEligible(field)) {
        close();
        return;
      }
      const value = field.value ?? "";
      if (value === lastPickedRef.current) return; // our own pick event
      lastPickedRef.current = null;
      scheduleFetch(field, value);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const field = activeRef.current;
      if (!field || !openRef.current) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        const next = Math.min(activeIdxRef.current + 1, itemsRef.current.length - 1);
        activeIdxRef.current = next;
        setActiveIdx(next);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const next = Math.max(activeIdxRef.current - 1, 0);
        activeIdxRef.current = next;
        setActiveIdx(next);
      } else if (e.key === "Enter") {
        const item = itemsRef.current[activeIdxRef.current];
        if (item !== undefined) {
          e.preventDefault();
          e.stopPropagation();
          pick(item);
        }
      } else if (e.key === "Escape") {
        // Close ONLY the suggestion dropdown, not an underlying dialog.
        e.preventDefault();
        e.stopPropagation();
        close();
      } else if (e.key === "Tab") {
        close();
      }
    };

    const reposition = () => {
      const field = activeRef.current;
      if (!openRef.current || !field) return;
      if (!field.isConnected) {
        close();
        return;
      }
      positionAt(field);
    };

    const onMouseDown = (e: MouseEvent) => {
      if (!openRef.current) return;
      if (e.target instanceof Node && dropdownContains(e.target)) return;
      const field = activeRef.current;
      if (e.target === field) return;
      close();
    };

    listEl = document.getElementById("global-suggest-list");
    const listWatcher = new MutationObserver(() => {
      listEl = document.getElementById("global-suggest-list");
    });
    listWatcher.observe(document.body, { childList: true, subtree: true });

    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("input", onInput, true);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("mousedown", onMouseDown, true);
    document.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);

    return () => {
      listWatcher.disconnect();
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("mousedown", onMouseDown, true);
      document.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!open || !pos || items.length === 0) return null;

  return createPortal(
    <ul
      id="global-suggest-list"
      role="listbox"
      aria-label="Smart suggestions from previously saved reports"
      data-global-suggest="1"
      className="max-h-44 overflow-y-auto rounded-md border border-zinc-200 bg-white py-1 shadow-lg"
      style={{
        position: "fixed",
        left: pos.left,
        top: pos.top,
        width: pos.width,
        zIndex: 9999,
      }}
    >
      {items.map((s, i) => (
        <li key={s}>
          <button
            type="button"
            role="option"
            aria-selected={i === activeIdx}
            title={s}
            className={`w-full truncate px-3 py-1.5 text-left text-sm hover:bg-zinc-100 ${
              i === activeIdx ? "bg-zinc-100 font-medium" : ""
            }`}
            onMouseDown={(e) => {
              // Keep the field focused so the picked value lands cleanly.
              e.preventDefault();
              pick(s);
            }}
          >
            {s}
          </button>
        </li>
      ))}
    </ul>,
    document.body,
  );
}
