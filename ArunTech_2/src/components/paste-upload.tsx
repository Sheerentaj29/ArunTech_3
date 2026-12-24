"use client";

// ─── Shared clipboard-paste support for image upload areas ───
// Every image/certificate upload area is focusable (tabIndex={0}) and
// carries an onPaste handler that calls extractUploadableFiles() and hands
// the result to the SAME onFiles handler the file-picker and drag-and-drop
// use — so existing validation, queueing, saving and persistence apply
// unchanged. Ctrl+V (Windows/Linux) and Cmd+V (macOS) both produce the
// DOM `paste` event; the file-picker and drag-and-drop flows are untouched.
//
// SCOPING (no cross-section leakage): a React onPaste handler fires only
// for paste events targeting the element itself or anything focusable
// inside it — a paste performed while a DIFFERENT section has focus never
// reaches another section's handler. Clicking the area focuses it (the
// areas get tabIndex={0}), so "click the area, then Ctrl+V" always works.

/** Files worth uploading from a clipboard event: images plus PDFs (the
 *  certificate sections accept PDF scans). Anything else is ignored so
 *  copying plain text never triggers an upload. */
export function extractUploadableFiles(dt: DataTransfer | null): File[] {
  if (!dt) return [];
  const acceptable = (f: File | null): f is File =>
    !!f &&
    (f.type.startsWith("image/") ||
      f.type === "application/pdf" ||
      /\.(png|jpe?g|pdf|webp|gif)$/i.test(f.name));
  const out: File[] = [];
  // Screen captures / copied files arrive on dataTransfer.files.
  for (const f of Array.from(dt.files ?? [])) if (acceptable(f)) out.push(f);
  if (out.length) return out;
  // Copied image content (e.g. right-click → Copy image) arrives as
  // dataTransfer items without a files listing.
  for (const item of Array.from(dt.items ?? [])) {
    if (item.kind === "file") {
      const f = item.getAsFile();
      if (acceptable(f)) out.push(f);
    }
  }
  return out;
}
