// ─── Tank RLA stored-image resolution ───
// Tank RLA image references (first-page primary photo, inspector signature /
// stamp, legacy standalone-report images) were recorded as ABSOLUTE paths on
// whichever machine the report was last edited on. When the workspace moves
// (e.g. /home/z/my-project/Arun-6 → /home/z/my-project/ArunTech_2) those raw
// strings no longer exist verbatim, so a plain existsSync() check fails and
// every surface (editor preview, review screen, PDF) shows a broken image.
//
// resolveStoredFile() (shared with every other asset family) already handles
// that: it normalises the reference to a storage-relative path, tries it
// under the CURRENT workspace root, then falls back to a basename search in
// the referenced storage subdirectory — the uploaded files themselves travel
// with the workspace. Tank RLA additionally requires the resolved file to
// live inside storage/tank-rla/ (upload containment rule), so the generic
// resolver is wrapped with that directory check here.
//
// Every tank-rla read path — the tank-rla-image route, the standalone
// tank-rla upload route, and the PDF generators — resolves through this one
// function, so a workspace move can never break image rendering again.
import { isAbsolute, join, relative } from "path";
import { WORKSPACE_ROOT } from "@/lib/workspace-root";
import { resolveStoredFile } from "@/lib/storage-paths";

/** The tank-rla image directory under the CURRENT workspace root. */
export const TANK_RLA_STORAGE_DIR = join(WORKSPACE_ROOT, "storage", "tank-rla");

/**
 * Resolve a stored tank-rla image reference to an absolute path that exists
 * on disk inside storage/tank-rla/. Returns null when the reference is
 * malformed, unresolvable, or points outside the tank-rla directory.
 */
export function resolveTankRlaStoredFile(raw: string | null | undefined): string | null {
  const p = resolveStoredFile(raw);
  if (!p) return null;
  const rel = relative(TANK_RLA_STORAGE_DIR, p);
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) return null;
  return p;
}
