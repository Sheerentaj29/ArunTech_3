"use client";

// ─── Tank RLA — Excel-like keyboard navigation for its tables ───
// ONE framework-free handler attached via onKeyDownCapture to every Tank RLA
// table (Technical Data · Nozzle Data · Shell identification · Shell UT
// Thickness · Minimum Required Thickness · Corrosion · Nozzle UT ·
// Inspection Status rows).
//
// BEHAVIOUR (spreadsheet-style):
//   Enter        → the cell BELOW in the SAME column (never submits a form).
//   ArrowDown    → the cell below in the same column.
//   ArrowUp      → the cell above in the same column.
//   ArrowRight   → the next editable cell on the right (only when the caret
//                  already sits at the END of the current cell's text, so
//                  in-cell text editing keeps working).
//   ArrowLeft    → the previous editable cell on the left (only from the
//                  START of the text).
//   The destination cell is focused and scrolled into view automatically.
//
// EDGE RULES:
//   • Dropdowns (<select>) are NEVER navigated with arrows — their native
//     keyboard option selection must keep working ("do not accidentally
//     trigger navigation while selecting an option"). A CLOSED select moves
//     down on Enter; an OPEN select (mouse / Alt+↓ / Space just opened it)
//     commits the option instead. Openness is tracked per-element with a
//     short-lived timestamp stamp.
//   • Multi-line textareas never navigate on Enter (Enter = newline); arrows
//     navigate only from the caret's line boundaries.
//   • Number inputs navigate on Up/Down like Excel (the mouse spinner still
//     increments/decrements).
//   • Rows/columns added or removed dynamically work automatically —
//     navigation is relative to the CURRENT DOM (rowIndex/cellIndex), not to
//     any cached registry.
//   • Read-only display cells (fetched BLUE values) and button-only cells
//     (the per-row + / delete columns) are skipped in the direction of
//     travel; navigation never leaves the current table.
//   • Cells marked data-nav-skip are excluded (escape hatch).

interface GridTarget {
  el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
  cell: HTMLTableCellElement;
}

/** Stamp set when a select's native dropdown is (or was just) open. */
const SELECT_OPEN_STAMP = "data-navSelectOpenAt";
const SELECT_OPEN_WINDOW_MS = 2500;

function markSelectOpen(el: HTMLElement): void {
  el.setAttribute(SELECT_OPEN_STAMP, String(Date.now()));
}

function selectMaybeOpen(el: HTMLElement): boolean {
  const at = Number(el.getAttribute(SELECT_OPEN_STAMP) ?? "0");
  return at > 0 && Date.now() - at < SELECT_OPEN_WINDOW_MS;
}

/** React-friendly listeners for <select> elements inside nav tables — clears
    the open stamp when the dropdown closes (change / blur / Escape). */
export const tankGridSelectOpenProps = {
  onMouseDown: (e: React.MouseEvent<HTMLSelectElement>) => markSelectOpen(e.currentTarget),
  onKeyDown: (e: React.KeyboardEvent<HTMLSelectElement>) => {
    if (e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp")) markSelectOpen(e.currentTarget);
    if (e.key === " " || e.key === "Enter") markSelectOpen(e.currentTarget);
  },
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) =>
    e.currentTarget.removeAttribute(SELECT_OPEN_STAMP),
  onBlur: (e: React.FocusEvent<HTMLSelectElement>) =>
    e.currentTarget.removeAttribute(SELECT_OPEN_STAMP),
};

function isFormControl(el: Element | null): el is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement {
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
}

function focusableIn(cell: HTMLTableCellElement): HTMLElement | null {
  const el = cell.querySelector("input, select, textarea");
  if (!el || el.hasAttribute("data-nav-skip")) return null;
  if ((el as HTMLInputElement).disabled || (el as HTMLInputElement).readOnly) return null;
  // Hidden inputs (file inputs visually replaced by buttons) are not
  // keyboard destinations.
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return null;
  return el as HTMLElement;
}

/** The row/cell grid coordinates of the event target (null outside tables). */
function targetOf(t: EventTarget | null): GridTarget | null {
  if (!t || !(t instanceof HTMLElement)) return null;
  const el = t.closest("input, select, textarea");
  if (!isFormControl(el)) return null;
  const cell = el.closest("td, th") as HTMLTableCellElement | null;
  if (!cell) return null;
  return { el, cell };
}

/** Focus `el`, keep the table's scroll position sane, and bring the
    destination into view when it sits outside the visible area. Text /
    number cells get their caret at the END of the value so the natural
    data-entry flow works immediately: type → Right/Enter → next cell. */
function focusCell(el: HTMLElement): void {
  el.focus({ preventScroll: true });
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    try {
      const len = el.value.length;
      el.setSelectionRange(len, len);
    } catch {
      // date / number controls may not support selection — ignore.
    }
  }
  // Prefer the browser's precise nearest-scroll: works for both the table's
  // own overflow-x container and the page scroller.
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
}

/** Move from `cell` to the next focusable cell in `dir`. Returns true when
    a destination was focused. Purely DOM-relative, so dynamically added
    rows/columns are picked up on every keystroke. */
function move(cell: HTMLTableCellElement, dir: "up" | "down" | "left" | "right"): boolean {
  const row = cell.parentElement as HTMLTableRowElement | null;
  const table = cell.closest("table");
  if (!row || !(table instanceof HTMLTableElement)) return false;

  if (dir === "left" || dir === "right") {
    const cells = Array.from(row.cells);
    const idx = cells.indexOf(cell);
    const step = dir === "right" ? 1 : -1;
    for (let i = idx + step; i >= 0 && i < cells.length; i += step) {
      const focusable = focusableIn(cells[i]);
      if (focusable) {
        focusCell(focusable);
        return true;
      }
    }
    return false; // row edge — Excel stops there too
  }

  // Vertical: keep the SAME column position; skip rows whose cell at this
  // position is not editable (colspan label rows, read-only tables).
  const ci = cell.cellIndex;
  const ri = row.rowIndex;
  const step = dir === "down" ? 1 : -1;
  for (let r = ri + step; r >= 0 && r < table.rows.length; r += step) {
    const targetRow = table.rows[r];
    const targetCell = targetRow.cells[ci] ?? null;
    // Column index must line up exactly — colspan layouts simply have no
    // cell at `ci` and are skipped without shifting the column.
    if (!targetCell || targetCell.cellIndex !== ci) continue;
    const focusable = focusableIn(targetCell);
    if (focusable) {
      focusCell(focusable);
      return true;
    }
  }
  return false;
}

/** Caret sits at the very start of the value? */
function caretAtStart(el: HTMLInputElement | HTMLTextAreaElement): boolean {
  const s = el.selectionStart ?? 0;
  const e = el.selectionEnd ?? 0;
  return s === 0 && e === 0;
}

/** Caret sits at the very end of the value? */
function caretAtEnd(el: HTMLInputElement | HTMLTextAreaElement): boolean {
  const len = el.value.length;
  const s = el.selectionStart ?? len;
  const e = el.selectionEnd ?? len;
  return s === len && e === len;
}

/** 0-based line index of the caret in a textarea value. */
function caretLine(el: HTMLTextAreaElement): number {
  const pos = el.selectionStart ?? 0;
  return el.value.slice(0, pos).split("\n").length - 1;
}

function lineCount(el: HTMLTextAreaElement): number {
  return el.value.split("\n").length;
}

/**
 * Attach as `onKeyDownCapture` on a Tank RLA <table>. Capture phase keeps
 * the behaviour uniform even if a cell stops bubbling.
 */
export function tankGridNavKeyDown(e: React.KeyboardEvent): void {
  const ev = e.nativeEvent as KeyboardEvent;
  // Only plain arrows and Enter — with/without modifiers that carry another
  // meaning (Shift+Enter, Alt+arrows, Ctrl+Enter shortcuts) are left alone.
  const key = ev.key;
  if (key !== "Enter" && key !== "ArrowUp" && key !== "ArrowDown" && key !== "ArrowLeft" && key !== "ArrowRight") return;
  if (ev.shiftKey || ev.ctrlKey || ev.metaKey || ev.altKey) return;

  const t = targetOf(e.target);
  if (!t) return;
  const { el, cell } = t;

  // Multi-line cells: Enter inserts a newline (existing client-requested
  // behaviour); arrows navigate only from the caret's line boundaries.
  if (el instanceof HTMLTextAreaElement) {
    if (key === "Enter") return;
    let dir: "up" | "down" | "left" | "right" | null = null;
    if (key === "ArrowUp" && caretLine(el) === 0) dir = "up";
    else if (key === "ArrowDown" && caretLine(el) === lineCount(el) - 1 && caretAtEnd(el)) dir = "down";
    else if (key === "ArrowLeft" && caretAtStart(el)) dir = "left";
    else if (key === "ArrowRight" && caretAtEnd(el)) dir = "right";
    if (dir && move(cell, dir)) e.preventDefault();
    return;
  }

  // Dropdowns: never navigate with arrows (native option selection keeps
  // working); Enter moves down only when the dropdown is closed.
  if (el instanceof HTMLSelectElement) {
    if (key === "Enter" && !selectMaybeOpen(el)) {
      e.preventDefault();
      move(cell, "down");
    }
    return;
  }

  // Single-line inputs (text / number / date …).
  if (key === "Enter") {
    // Never submit anything from inside a grid; Excel semantics: DOWN.
    e.preventDefault();
    move(cell, "down");
    return;
  }
  if (key === "ArrowUp") {
    e.preventDefault(); // also stops number inputs from incrementing
    move(cell, "up");
    return;
  }
  if (key === "ArrowDown") {
    e.preventDefault(); // also stops number inputs from decrementing
    move(cell, "down");
    return;
  }
  // Left / right: first let the caret move inside the cell's own text —
  // navigate only when it already sits at the boundary (Excel-like).
  if (key === "ArrowLeft" && caretAtStart(el)) {
    if (move(cell, "left")) e.preventDefault();
    return;
  }
  if (key === "ArrowRight" && caretAtEnd(el)) {
    if (move(cell, "right")) e.preventDefault();
  }
}
