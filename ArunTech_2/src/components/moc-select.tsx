"use client";

// ─── Shared MOC (Material of Construction) picker ───
// Used by the report editors (Hardness, RLA nozzles, Borescope, Tank RLA, …)
// so every report offers the SAME three-option MOC dropdown:
//   1. Carbon Steel   2. Stainless Steel   3. Custom
// Picking "Custom" reveals an editable text input whose typed value is
// stored VERBATIM — never normalized to a default, never blanked — so it
// persists with the report and prints exactly as entered in the editor,
// preview, generated PDF and Word document. A saved non-standard value
// (including legacy free-text grades) reopens as Custom with its text
// prefilled.
import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";

/** The two standard MOC values with report behaviour attached (chart/standard selection). */
export const MOC_STANDARD_OPTIONS = ["Carbon Steel", "Stainless Steel"] as const;

/** The literal dropdown entry that switches the picker into free-text mode. */
export const MOC_CUSTOM = "Custom";

export function isStandardMoc(v: string): boolean {
  return v === "Carbon Steel" || v === "Stainless Steel";
}

export function MocSelect({
  value,
  onChange,
  stack = false,
  disabled = false,
  triggerClassName = "h-8 w-[150px] shrink-0 text-sm",
}: {
  value: string;
  onChange: (v: string) => void;
  /** stack=true renders the dropdown above the input (narrow table cells);
      stack=false (default) renders them side by side. */
  stack?: boolean;
  disabled?: boolean;
  triggerClassName?: string;
}) {
  // Custom mode is derived from the stored value so a saved custom entry
  // reopens with its input visible and prefilled (same model as
  // CellSelectCustom / UtGovChoiceInput).
  const [customMode, setCustomMode] = useState(false);
  const showInput = customMode || (value !== "" && !isStandardMoc(value));
  const selected = isStandardMoc(value) && !customMode ? value : showInput ? MOC_CUSTOM : "";
  return (
    <div className={stack ? "space-y-1" : "flex items-center gap-1"}>
      <Select
        value={selected}
        onValueChange={(v) => {
          if (v === MOC_CUSTOM) {
            setCustomMode(true);
            // Keep a previously typed custom value; clear a standard
            // selection so typing starts fresh (never silently rewritten).
            if (isStandardMoc(value)) onChange("");
            return;
          }
          setCustomMode(false);
          onChange(v);
        }}
        disabled={disabled}
      >
        <SelectTrigger className={triggerClassName} disabled={disabled}>
          <SelectValue placeholder="Select MOC" />
        </SelectTrigger>
        <SelectContent>
          {[...MOC_STANDARD_OPTIONS, MOC_CUSTOM].map((o) => (
            <SelectItem key={o} value={o} showCheckMark={false}>{o}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {showInput && (
        <Input
          value={value}
          onChange={(e) => {
            setCustomMode(true);
            onChange(e.target.value);
          }}
          placeholder="Type the exact MOC"
          className="h-8 min-w-0 flex-1 text-sm"
          disabled={disabled}
        />
      )}
    </div>
  );
}
