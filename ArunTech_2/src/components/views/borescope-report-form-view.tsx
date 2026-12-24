"use client";

// ─── Borescope Inspection Report — report editor ───
// ELEVENTH main category. A fully independent module: its own form, saved
// reports, review preview and PDF/Word generation — nothing shared with the
// Piping / Vessel / Tank / Metro / Hardness / RLA / UT (GOV) workflows.
// Navigation follows the same orange circular step indicator as every other
// module, THREE grouped steps:
//   1  Report Details, Photographs & Sign-Off  (logo banner + cover-page
//                                              fields + the inspection
//                                              photograph gallery + the
//                                              Inspected / Reviewed / Approved
//                                              sign-off with per-person
//                                              signature uploads — the whole
//                                              sign-off lives in step 1,
//                                              client request 2026-12-21)
//   2  Results, Observation & Tube Tables      (sections 1-4: two rich-text
//                                              areas + the two FIXED-label
//                                              tables — numeric-only value
//                                              cells, Tube Length with the
//                                              fixed "m" unit)
//   3  Tube Layout                             (the layout photograph; the
//                                              former per-tube "Report Tube
//                                              Sections" editor was REMOVED
//                                              at the client's request,
//                                              2026-12-21 — its report output
//                                              is removed too)
// Nothing is prefilled with sample data: every value field starts EMPTY.
import { ClickableSteps } from "@/components/step-indicator";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  FileCheck2,
  Camera,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAutosave, readAutosaveBackup } from "@/hooks/use-autosave";
import { AutosaveStatus } from "@/components/autosave-status";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MocSelect } from "@/components/moc-select";
import { extractUploadableFiles } from "@/components/paste-upload";
import { SuggestInput } from "@/components/ui/suggest-input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AuthImage } from "@/components/auth-image";
import { RichTextArea } from "@/components/rich-text";
import { useAppStore } from "@/lib/store";
import { apiFetch } from "@/lib/api-client";
import { resolveClientLogo } from "@/lib/client-logo-mapping";
import {
  defaultBorescopeFormState,
  normalizeBorescopeFormState,
  BORESCOPE_TUBE_DETAIL_FIELDS,
  BORESCOPE_TUBE_DETAIL_INT_KEYS,
  BORESCOPE_TUBE_DETAIL_DECIMAL_KEYS,
  BORESCOPE_INSTRUMENT_FIELDS,
  BORESCOPE_INSTRUMENT_DECIMAL_KEYS,
  BORESCOPE_REMOVABLE_SECTIONS,
  type BorescopeFormState,
} from "@/lib/borescope-form";

// ─── Remove-section control ───
// Small − control beside every removable section heading. Removing only
// records the section key in form.hiddenSections — entered data is kept
// and the section can be restored from the "Removed sections" panel.
// Removed sections never appear in the PDF / Word exports.
function RemoveSectionButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button
      size="sm"
      variant="ghost"
      className="h-7 w-7 shrink-0 p-0 text-zinc-400 hover:bg-red-50 hover:text-red-600"
      title={`Remove "${label}" from the report — its content is kept and can be restored`}
      aria-label={`Remove section ${label}`}
      onClick={onClick}
    >
      <Minus className="h-4 w-4" />
    </Button>
  );
}

const BORESCOPE_SECTION_LABELS: Record<string, string> = Object.fromEntries(
  BORESCOPE_REMOVABLE_SECTIONS.map((s) => [s.key, s.label]),
);

interface BorescopePhotoMeta {
  id: string;
  fileName: string;
  category: string;
  caption?: string | null;
}

interface BorescopeReportRecord {
  id: string;
  reportNumber: string;
  reportType: string;
  clientId: string;
  plantId: string | null;
  location: string | null;
  inspectionDate: string;
  status: string;
  revisionNumber: number;
  inspectorName: string;
  formState: string | null;
  approvedAt?: string | null;
  approvedByName?: string | null;
  client?: { id: string; name: string };
  plant?: { id: string; name: string; location: string | null } | null;
  photos?: Array<{ id: string; fileName: string; category: string; caption?: string | null }>;
}

interface ClientOption {
  id: string;
  name: string;
  logoPath?: string | null;
  metro?: boolean;
  plants: Array<{ id: string; name: string; location: string | null }>;
}

// ─── Navigation — maximum FOUR steps, grouped like the other modules ───
const BORESCOPE_STEPS = [
  "Report Details, Photographs & Sign-Off",
  "Results, Observation & Tube Tables",
  "Tube Layout",
];

export function BorescopeReportFormView() {
  const {
    selectedBorescopeReportId, openBorescopeReport, setView, goToMyDashboard, refresh, user,
  } = useAppStore();
  // Normal users get an auto-generated report number; admins may type one.
  const isAdminUser = user?.dashboardRole === "ADMIN";
  // editingBorescopeReportId = null means a brand-new report; it is set right
  // after the first save so later saves become updates.
  const { editingBorescopeReportId: editingId, setEditingBorescopeReportId } = useAppStore();

  const [report, setReport] = useState<BorescopeReportRecord | null>(null);
  const [form, setForm] = useState<BorescopeFormState>(defaultBorescopeFormState());
  // photoId → metadata (loaded with the report, extended on upload)
  const [photoMeta, setPhotoMeta] = useState<Record<string, BorescopePhotoMeta>>({});

  // header fields
  const [reportNumber, setReportNumber] = useState("");
  const [clientId, setClientId] = useState("");
  const [plantId, setPlantId] = useState("");
  const [location, setLocation] = useState("");
  const [inspectionDate, setInspectionDate] = useState("");
  const [inspectorName, setInspectorName] = useState("");
  const [approvedAt, setApprovedAt] = useState<string | null>(null);

  // ── wizard + saves ──
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [clients, setClients] = useState<ClientOption[]>([]);
  const pendingUploads = useRef<Array<{ category: string; file: File; tubeId?: string }>>([]);

  const updateForm = useCallback((patch: Partial<BorescopeFormState>) => {
    setForm((f) => ({ ...f, ...patch }));
  }, []);

  // Decimal input filter (client request, numeric-only cells): digits and at
  // most one "." survive — alphabetic characters can never be entered and no
  // zero is auto-inserted (an empty cell stays empty while typing).
  function filterDecimal(v: string): string {
    return v.replace(/[^0-9.]/g, "").replace(/\.(?=.*\.)/g, "");
  }

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiFetch<{ items: ClientOption[] }>("/api/clients");
        setClients(res.items ?? []);
      } catch { /* dropdown stays empty */ }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectableClients = useMemo(() => {
    const standard = clients.filter((c) => !c.metro);
    const saved = clientId ? clients.find((c) => c.id === clientId) : undefined;
    if (saved && saved.metro && !standard.some((c) => c.id === saved.id)) {
      return [saved, ...standard];
    }
    return standard;
  }, [clients, clientId]);

  const plantsForClient = useMemo(
    () => clients.find((c) => c.id === clientId)?.plants ?? [],
    [clients, clientId],
  );

  function onClientChange(nextClientId: string) {
    const c = clients.find((cl) => cl.id === nextClientId);
    setClientId(nextClientId);
    const firstPlant = c?.plants[0];
    setPlantId(firstPlant?.id ?? "");
    setLocation(firstPlant?.location ?? "");
  }

  function onPlantChange(nextPlantId: string) {
    setPlantId(nextPlantId);
    const p = plantsForClient.find((pl) => pl.id === nextPlantId);
    setLocation(p?.location ?? "");
  }

  // ── load an existing report ──
  useEffect(() => {
    if (!editingId) return;
    void (async () => {
      setLoading(true);
      setError("");
      try {
        const r = await apiFetch<BorescopeReportRecord>(`/api/borescope/${editingId}`);
        setReport(r);
        setReportNumber(r.reportNumber);
        setClientId(r.clientId);
        setPlantId(r.plantId ?? "");
        setLocation(r.location ?? "");
        setInspectionDate((r.inspectionDate ?? "").slice(0, 10));
        setInspectorName(r.inspectorName ?? "");
        setApprovedAt(r.approvedAt ?? null);
        const loadedForm = normalizeBorescopeFormState(r.formState ? JSON.parse(r.formState) : {});
        setForm(loadedForm);
        setReportStatus(r.status ?? null);
        const serverSnap = JSON.stringify({ form: loadedForm, reportNumber: r.reportNumber, location: r.location ?? "", inspectionDate: (r.inspectionDate ?? "").slice(0, 10), inspectorName: r.inspectorName ?? "" });
        autosave.setBaseline(serverSnap);
        const backup = readAutosaveBackup(`aruntech:autosave:borescope:${r.id}`);
        if (backup && backup.ts > Date.parse((r as { updatedAt?: string }).updatedAt ?? "") && backup.snapshot !== serverSnap) {
          try {
            const parsed = JSON.parse(backup.snapshot) as { form?: unknown; reportNumber?: string; location?: string; inspectionDate?: string; inspectorName?: string };
            if (parsed.reportNumber !== undefined) setReportNumber(parsed.reportNumber);
            if (parsed.location !== undefined) setLocation(parsed.location);
            if (parsed.inspectionDate !== undefined) setInspectionDate(parsed.inspectionDate.slice(0, 10));
            if (parsed.inspectorName !== undefined) setInspectorName(parsed.inspectorName);
            setForm(normalizeBorescopeFormState((parsed.form ?? {}) as Parameters<typeof normalizeBorescopeFormState>[0]));
            toast.success(`Recovered unsaved changes from ${new Date(backup.ts).toLocaleTimeString()} — saved automatically.`);
          } catch { /* corrupted backup — ignore */ }
        }
        const meta: Record<string, BorescopePhotoMeta> = {};
        for (const p of r.photos ?? []) {
          meta[p.id] = { id: p.id, fileName: p.fileName, category: p.category, caption: p.caption };
        }
        setPhotoMeta(meta);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load report");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId]);

  // ── save the header: POST creates, PUT updates ──
  // opts.silent: the autosave path — no toasts, just a success id/boolean.
  async function saveHeader(opts?: { silent?: boolean }): Promise<string | null> {
    const quiet = opts?.silent === true;
    if (!reportNumber.trim()) { if (!quiet) toast.error("Report number is required — please enter a report number"); return null; }
    if (!clientId) { if (!quiet) toast.error("Client is required"); return null; }
    if (!plantId) { if (!quiet) toast.error("Plant Location is required"); return null; }
    setSaving(true);
    try {
      let id = editingId;
      const payload = {
        reportNumber: reportNumber.trim(),
        clientId,
        plantId: plantId || null,
        location: location.trim(),
        inspectionDate,
        inspectorName: inspectorName.trim() || "",
        formState: form,
      };
      if (!id) {
        const created = await apiFetch<BorescopeReportRecord>("/api/borescope", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        id = created.id;
        // Show the (possibly auto-generated) report number in the field.
        setReportNumber(created.reportNumber);
        setEditingBorescopeReportId(id);
        if (!quiet) toast.success("Borescope Inspection report created");
      } else {
        await apiFetch(`/api/borescope/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }
      if (pendingUploads.current.length > 0 && id) {
        const queued = pendingUploads.current;
        pendingUploads.current = [];
        for (const u of queued) await uploadOne(u.category, u.file, id, undefined, u.tubeId);
      }
      return id;
    } catch (e) {
      if (!quiet) toast.error((e as Error).message ?? "Save failed");
      return null;
    } finally {
      setSaving(false);
    }
  }

  // ── application-wide autosave (client request): debounced silent saves
  // with a localStorage crash backup and an unobtrusive status pill. ──
  const [reportStatus, setReportStatus] = useState<string | null>(null);
  const AUTOSAVE_EDITABLE = ["Draft", "Returned for Revision", "Changes Pending Review"];
  const autosaveSnapshot = useMemo(
    () => JSON.stringify({ form, reportNumber, location, inspectionDate, inspectorName }),
    [form, reportNumber, location, inspectionDate, inspectorName],
  );
  const autosave = useAutosave({
    enabled:
      Boolean(editingId) &&
      (!reportStatus || AUTOSAVE_EDITABLE.includes(reportStatus)) &&
      Boolean(reportNumber.trim()) && Boolean(clientId) && Boolean(plantId),
    snapshot: autosaveSnapshot,
    save: () => saveHeader({ silent: true }).then((savedId) => Boolean(savedId)),
    storageKey: editingId ? `aruntech:autosave:borescope:${editingId}` : null,
    debounceMs: 1200,
  });

  // ── per-step save: persist the current form without navigating ──
  const [savingTable, setSavingTable] = useState<string | null>(null);
  async function saveTableNow(label: string) {
    setSavingTable(label);
    try {
      const id = editingId ?? (await saveHeader());
      if (!id) return;
      await apiFetch(`/api/borescope/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportNumber: reportNumber.trim(),
          clientId,
          plantId: plantId || null,
          location: location.trim(),
          inspectionDate,
          inspectorName: inspectorName.trim() || "",
          formState: form,
        }),
      });
    } catch (e) {
      toast.error((e as Error).message ?? "Save failed");
    } finally {
      setSavingTable(null);
    }
  }

  // ── image helpers (client-side validation mirrors the API rules) ──
  function validateUploadFile(file: File): string | null {
    if (!file.type.startsWith("image/")) {
      return `"${file.name}" is not an image file. Allowed: PNG, JPG, JPEG, WebP, GIF.`;
    }
    if (file.size > 10 * 1024 * 1024) return `"${file.name}" is too large (max 10 MB).`;
    return null;
  }

  async function uploadOne(
    category: string,
    file: File,
    reportId: string,
    replacePhotoId?: string,
    tubeEntryId?: string,
  ): Promise<void> {
    const problem = validateUploadFile(file);
    if (problem) { toast.error(problem); return; }
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("caption", "");
      fd.append("category", category);
      if (tubeEntryId) fd.append("tubeId", tubeEntryId);
      if (replacePhotoId) fd.append("replacePhotoId", replacePhotoId);
      const token = typeof window !== "undefined" ? window.localStorage.getItem("ira_session_token") : null;
      const res = await fetch(`/api/borescope/${reportId}/photos`, {
        method: "POST",
        body: fd,
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error ?? "Upload failed");
      }
      const photo = await res.json();
      setPhotoMeta((m) => ({
        ...m,
        [photo.id]: { id: photo.id, fileName: photo.fileName, category, caption: photo.caption ?? null },
      }));
      if (category === "TUBE" && tubeEntryId && !replacePhotoId) {
        // A new tube photograph is appended to its tube entry's photo list;
        // an in-place REPLACE keeps the same id, so no list change is needed.
        setForm((f) => ({
          ...f,
          tubes: f.tubes.map((t) => (t.id === tubeEntryId ? { ...t, photos: [...t.photos, photo.id] } : t)),
        }));
      }
      toast.success(replacePhotoId ? `Replaced with "${file.name}"` : `Uploaded "${file.name}"`);
    } catch (e) {
      toast.error(`${replacePhotoId ? "Replace" : "Upload"} failed for "${file.name}": ${(e as Error).message}`);
    }
  }

  async function removePhoto(category: string, photoId: string, tubeEntryId?: string) {
    try {
      await apiFetch(`/api/borescope/${editingId}/photos/${photoId}`, { method: "DELETE" });
      setPhotoMeta((m) => {
        const next = { ...m };
        delete next[photoId];
        return next;
      });
      if (category === "TUBE" && tubeEntryId) {
        setForm((f) => ({
          ...f,
          tubes: f.tubes.map((t) => (t.id === tubeEntryId ? { ...t, photos: t.photos.filter((p) => p !== photoId) } : t)),
        }));
      }
      if (category === "TUBE_LAYOUT") {
        setForm((f) => ({ ...f, tubeLayoutPhotoId: "" }));
      }
      toast.success("Removed");
    } catch (e) {
      toast.error((e as Error).message ?? "Delete failed");
    }
  }

  // ── caption update (PUT /api/borescope/[id]/photos/[photoId]) ──
  async function setPhotoCaption(photoId: string, caption: string) {
    setPhotoMeta((m) => ({ ...m, [photoId]: { ...m[photoId], caption } }));
    if (!editingId) return;
    try {
      await apiFetch(`/api/borescope/${editingId}/photos/${photoId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caption }),
      });
    } catch (e) {
      toast.error((e as Error).message ?? "Caption update failed");
    }
  }

  // ── general Inspection Photographs gallery (category PHOTO) ──
  const galleryPhotos = Object.values(photoMeta)
    .filter((p) => p.category === "PHOTO")
    .sort((a, b) => (a.fileName || "").localeCompare(b.fileName || ""));
  function onGalleryFiles(files: FileList | File[]) {
    queueOrUpload("PHOTO", files);
  }
  function removeGalleryPhoto(photoId: string) {
    void removePhoto("PHOTO", photoId);
  }
  function replaceGalleryPhoto(photoId: string, file: File) {
    if (editingId) void uploadOne("PHOTO", file, editingId, photoId);
  }

  // ── Certificate uploads (category CERTIFICATE) — the same large, convenient
  // upload area used for the inspection galleries: click anywhere / drag and
  // drop, multiple certificates, caption + replace + remove, persisted with
  // the report and printed in the PDF/Word export ("Certificate N"). ──
  const certPhotos = Object.values(photoMeta)
    .filter((p) => p.category === "CERTIFICATE")
    .sort((a, b) => (a.fileName || "").localeCompare(b.fileName || ""));
  function onCertFiles(files: FileList | File[]) {
    // CLIENT REQUEST: a certificate section holds at most TWO certificates.
    const all: File[] = Array.from(files);
    const existing = certPhotos.length
      + pendingUploads.current.filter((p) => p.category === "CERTIFICATE").length;
    const allowed = Math.max(0, 2 - existing);
    if (allowed === 0) { toast.error("A certificate section holds a maximum of two certificates — replace or remove one first."); return; }
    if (all.length > allowed) toast.error(`A certificate section holds a maximum of two certificates — the first ${allowed} file(s) were kept.`);
    queueOrUpload("CERTIFICATE", all.slice(0, allowed));
  }
  function removeCertPhoto(photoId: string) {
    void removePhoto("CERTIFICATE", photoId);
  }
  function replaceCertPhoto(photoId: string, file: File) {
    if (editingId) void uploadOne("CERTIFICATE", file, editingId, photoId);
  }

  // Queue uploads for a not-yet-saved report, then store them at first save.
  function queueOrUpload(category: string, files: FileList | File[], tubeEntryId?: string) {
    for (const f of Array.from(files)) {
      const problem = validateUploadFile(f);
      if (problem) { toast.error(problem); continue; }
      if (editingId) {
        void uploadOne(category, f, editingId, undefined, tubeEntryId);
      } else {
        pendingUploads.current.push({ category, file: f, tubeId: tubeEntryId });
      }
    }
    if (!editingId) {
      toast.info(`${Array.from(files).length} image(s) kept — fill Client and Plant Location, then Save to store them.`);
    }
  }

  // ── tube layout upload — a single image slot ──
  const layoutPhotoId = form.tubeLayoutPhotoId
    ? (photoMeta[form.tubeLayoutPhotoId] ?? null)
    : (Object.values(photoMeta).find((p) => p.category === "TUBE_LAYOUT") ?? null);

  function onLayoutFiles(files: FileList | File[]) {
    const list = Array.from(files);
    if (list.length === 0) return;
    const file = list[0];
    if (editingId) {
      // The TUBE_LAYOUT slot holds a single photograph — the upload endpoint
      // replaces the previous one, so a plain upload is the whole replace.
      void uploadOne("TUBE_LAYOUT", file, editingId);
      setForm((f) => ({ ...f, tubeLayoutPhotoId: "" }));
    } else {
      pendingUploads.current = pendingUploads.current.filter((u) => u.category !== "TUBE_LAYOUT");
      pendingUploads.current.push({ category: "TUBE_LAYOUT", file });
      toast.info("Tube layout image kept — Save the report to store it.");
    }
  }

  // ── wizard navigation ──
  async function proceedToNext() {
    const id = await saveHeader();
    if (!id) return;
    setStep((s) => Math.min(s + 1, BORESCOPE_STEPS.length));
  }

  async function backToPrevious() {
    setStep((s) => Math.max(s - 1, 1));
  }

  function openReview() {
    if (report) openBorescopeReport(report.id);
    else if (editingId) openBorescopeReport(editingId);
  }

  // ═══ STEP 1 — REPORT DETAILS + PHOTOGRAPHS + SIGN-OFF ═══
  function renderStep1() {
    const so = form.signOff;
    const patchSign = (col: "prepared" | "reviewed" | "approved", patch: Partial<BorescopeFormState["signOff"]["prepared"]>) => {
      updateForm({ signOff: { ...so, [col]: { ...so[col], ...patch } } });
    };
    return (
      <div className="space-y-4">
        {/* ─── LOGO BANNER — the SAME presentation as the other report
              modules (RFET / ECT): ArunTech logo LEFT, client logo RIGHT ─── */}
        <div className="flex items-center justify-between">
          <div className="flex h-[70px] w-[140px] items-center justify-center overflow-hidden border border-zinc-300 bg-white">
            <AuthImage
              src="/api/settings/service-logo"
              alt="Aruntech Logo"
              className="max-h-[88%] max-w-[92%] object-contain"
            />
          </div>
          <div className="flex h-[70px] w-[140px] items-center justify-center overflow-hidden border border-zinc-300 bg-white">
            {(() => {
              const selectedClient = clients.find((c) => c.id === clientId);
              if (!selectedClient) {
                return <span className="text-center text-[10px] text-zinc-500">Select a client<br />to preview logo</span>;
              }
              const mappedLogoFile = resolveClientLogo(selectedClient.name);
              if (mappedLogoFile) {
                return (
                  <AuthImage
                    src={`/api/client-logo/${mappedLogoFile}`}
                    alt={`${selectedClient.name} Logo`}
                    className="max-h-[88%] max-w-[92%] object-contain"
                  />
                );
              } else if (selectedClient.logoPath) {
                return (
                  <AuthImage
                    src={`/api/clients/${selectedClient.id}/logo`}
                    alt={`${selectedClient.name} Logo`}
                    className="max-h-[88%] max-w-[92%] object-contain"
                  />
                );
              }
              return (
                <span className="text-center text-[10px] text-zinc-500">
                  {selectedClient.name.slice(0, 24)}<br />Client Logo
                </span>
              );
            })()}
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Report Header</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label>Report Number *</Label>
              <Input
                value={reportNumber}
                onChange={(e) => setReportNumber(e.target.value.toUpperCase())}
                placeholder="e.g. BSC/001 — type your own report number"
              />
            </div>
            <div className="space-y-2">
              <Label>Report Type</Label>
              <Input value="Borescope Inspection Report" disabled className="text-sm" />
            </div>
            {/*
              Client and Plant Location are selected ONCE when the report is
              created. While EDITING an existing report they are shown
              read-only — the user is never asked to pick them again.
            */}
            {editingId ? (
              <>
                <div className="space-y-2">
                  <Label>Client</Label>
                  <Input value={clients.find((c) => c.id === clientId)?.name ?? "—"} disabled className="text-sm" />
                </div>
                <div className="space-y-2">
                  <Label>Plant Location</Label>
                  <Input
                    value={(() => {
                      const p = plantsForClient.find((pl) => pl.id === plantId);
                      return p ? `${p.name}${p.location ? ` · ${p.location}` : ""}` : "—";
                    })()}
                    disabled
                    className="text-sm"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <Label>Client *</Label>
                  <Select value={clientId} onValueChange={onClientChange}>
                    <SelectTrigger><SelectValue placeholder="Select Client" /></SelectTrigger>
                    <SelectContent>
                      {selectableClients.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Plant Location *</Label>
                  <Select value={plantId} onValueChange={onPlantChange} disabled={!clientId}>
                    <SelectTrigger><SelectValue placeholder="Select plant" /></SelectTrigger>
                    <SelectContent>
                      {plantsForClient.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} {p.location ? `· ${p.location}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            <div className="space-y-2">
              <Label>Inspection Date</Label>
              <Input type="date" value={inspectionDate} onChange={(e) => setInspectionDate(e.target.value)} className="text-sm" />
            </div>
            <div className="space-y-2">
              <Label>Inspector Name</Label>
              <SuggestInput field="inspectorName" value={inspectorName} onChange={(v) => setInspectorName(v)} placeholder="Defaults to your account name" className="text-sm" />
            </div>
          </CardContent>
        </Card>

        {/* ─── SIGN-OFF — Inspected By / Reviewed By / Approved By. The
              COMPLETE sign-off lives in step 1 (client request 2026-12-21):
              names, designations and dates are editable and never prefilled,
              and each person's signature image is uploaded from the computer
              right here — shown alongside their name and designation, saved
              with the report and printed in the PDF and Word cover. ─── */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sign-Off — Inspected By / Reviewed By / Approved By</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {([
                ["prepared", "Inspected By", "SIGN_PREPARED"],
                ["reviewed", "Reviewed By", "SIGN_REVIEWED"],
                ["approved", "Approved By", "SIGN_APPROVED"],
              ] as Array<["prepared" | "reviewed" | "approved", string, string]>).map(([col, label, cat]) => {
                const scan = Object.values(photoMeta).find((p) => p.category === cat);
                return (
                  <div key={col} className="space-y-2 rounded-md border p-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-semibold">{label}</Label>
                      <label className="cursor-pointer">
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) queueOrUpload(cat, [f]);
                            e.currentTarget.value = "";
                          }}
                        />
                        <span className="inline-flex h-7 cursor-pointer items-center justify-center rounded-md border bg-background px-2 text-xs font-medium hover:bg-muted">
                          {scan ? "Replace" : "Upload"} Signature
                        </span>
                      </label>
                    </div>
                    {scan ? (
                      <div className="relative h-16 overflow-hidden rounded border bg-white">
                        <AuthImage
                          src={editingId ? `/api/borescope/${editingId}/photos/${scan.id}` : ""}
                          alt={`${label} signature`}
                          className="h-full w-full object-contain"
                        />
                        <button
                          onClick={() => void removePhoto(cat, scan.id)}
                          className="absolute top-1 right-1 z-10 rounded-full bg-red-600 p-0.5 text-white hover:bg-red-700"
                          title="Remove signature"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex h-16 items-center justify-center rounded border border-dashed border-zinc-300 text-[11px] text-muted-foreground">
                        No signature uploaded
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <Label className="text-xs">Name</Label>
                      <Input
                        value={so[col].name}
                        onChange={(e) => patchSign(col, { name: e.target.value })}
                        placeholder="Name"
                        className="h-8 text-sm"
                      />
                      <Label className="text-xs">Designation</Label>
                      <Input
                        value={so[col].designation}
                        onChange={(e) => patchSign(col, { designation: e.target.value })}
                        placeholder="Designation"
                        className="h-8 text-sm"
                      />
                      <Label className="text-xs">Date</Label>
                      <Input
                        type="date"
                        value={so[col].date}
                        onChange={(e) => patchSign(col, { date: e.target.value })}
                        className="h-8 text-sm"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              The cover page prints these columns with the Name, Designation, Signature and Date rows — the uploaded signatures and typed details appear identically in the PDF and Word report. A blank Reviewed By falls back to the company-standard reviewer.
            </p>
          </CardContent>
        </Card>

        {/* ─── INSPECTION PHOTOGRAPHS — general gallery, now on step 1 with
              the rest of the standard first-step information (six per page in
              the PDF/Word export, automatic "Figure N" captions) ─── */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Inspection Photographs ({galleryPhotos.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              General inspection photographs — laid out six per page (two per row, three rows) in the PDF/Word export,
              with automatic “Figure N” captions. Upload JPEG, PNG, WebP or GIF (max 10 MB each). Captions are optional.
            </p>
            <div
              tabIndex={0}
              onPaste={(e) => {
                const files = extractUploadableFiles(e.clipboardData);
                if (!files.length) return;
                e.preventDefault();
                onGalleryFiles(files);
              }}
              className="cursor-pointer rounded-md border-2 border-dashed border-zinc-300 p-3 text-center transition-colors hover:border-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50"
              onDragOver={(e) => { e.preventDefault(); }}
              onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files) onGalleryFiles(e.dataTransfer.files); }}
              onClick={() => {
                const input = document.createElement("input");
                input.type = "file";
                input.accept = "image/jpeg,image/png,image/webp,image/gif";
                input.multiple = true;
                input.onchange = (e) => { const t = e.target as HTMLInputElement; if (t.files) onGalleryFiles(t.files); };
                input.click();
              }}
            >
              <Camera className="mx-auto mb-1 h-5 w-5 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">Drag and drop photographs here, or click to select files</p>
            </div>
            {galleryPhotos.length > 0 && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {galleryPhotos.map((photo) => (
                  <div key={photo.id} className="overflow-hidden rounded-md border">
                    <div className="relative aspect-video bg-zinc-100">
                      <AuthImage
                        src={editingId ? `/api/borescope/${editingId}/photos/${photo.id}` : ""}
                        alt={photo.fileName}
                        className="h-full w-full object-contain"
                      />
                      <button
                        onClick={() => removeGalleryPhoto(photo.id)}
                        className="absolute top-1 right-1 z-10 rounded-full bg-red-600 p-1 text-white hover:bg-red-700"
                        title="Remove photograph"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="space-y-1 p-1.5">
                      <p className="truncate text-[10px] text-muted-foreground" title={photo.fileName}>{photo.fileName}</p>
                      <input
                        type="text"
                        className="h-6 w-full rounded border bg-background px-1 text-[10px]"
                        placeholder="Caption (optional)"
                        value={photo.caption ?? ""}
                        onChange={(e) => setPhotoCaption(photo.id, e.target.value)}
                        title="Optional caption printed beside this photograph"
                      />
                      <label className="block cursor-pointer">
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="hidden"
                          onChange={(e) => { const f = e.target.files?.[0]; if (f) replaceGalleryPhoto(photo.id, f); e.currentTarget.value = ""; }}
                        />
                        <span className="inline-flex h-6 w-full cursor-pointer items-center justify-center rounded border bg-background text-[10px] font-medium hover:bg-muted">Replace</span>
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ─── CERTIFICATES — the same large upload area as the photo gallery
              (category CERTIFICATE): click anywhere / drag and drop, multiple
              certificates, optional caption, replace + remove. Persisted with
              the report and printed in the PDF/Word export ("Certificate N"). ─── */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Certificates ({certPhotos.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Calibration / inspection certificates — the same convenient upload area as the photo gallery.
              Upload JPG, JPEG or PNG (PDF certificate scans are also supported where the report format allows).
              Multiple certificates are numbered automatically (“Certificate N”) in the PDF/Word export. Captions are optional.
            </p>
            <div
              tabIndex={0}
              onPaste={(e) => {
                const files = extractUploadableFiles(e.clipboardData);
                if (!files.length) return;
                e.preventDefault();
                onCertFiles(files);
              }}
              className="cursor-pointer rounded-md border-2 border-dashed border-zinc-300 p-6 text-center transition-colors hover:border-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50"
              onDragOver={(e) => { e.preventDefault(); }}
              onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files) onCertFiles(e.dataTransfer.files); }}
              onClick={() => {
                const input = document.createElement("input");
                input.type = "file";
                input.accept = "image/jpeg,image/png,image/webp,image/gif";
                input.multiple = true;
                input.onchange = (e) => { const t = e.target as HTMLInputElement; if (t.files) onCertFiles(t.files); };
                input.click();
              }}
            >
              <Camera className="mx-auto mb-1 h-6 w-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Drag and drop certificate files here, or click anywhere in this area to select files</p>
            </div>
            {certPhotos.length > 0 && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {certPhotos.map((photo) => (
                  <div key={photo.id} className="overflow-hidden rounded-md border">
                    <div className="relative aspect-video bg-zinc-100">
                      <AuthImage
                        src={editingId ? `/api/borescope/${editingId}/photos/${photo.id}` : ""}
                        alt={photo.fileName}
                        className="h-full w-full object-contain"
                      />
                      <button
                        onClick={() => removeCertPhoto(photo.id)}
                        className="absolute top-1 right-1 z-10 rounded-full bg-red-600 p-1 text-white hover:bg-red-700"
                        title="Remove certificate"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="space-y-1 p-1.5">
                      <p className="truncate text-[10px] text-muted-foreground" title={photo.fileName}>{photo.fileName}</p>
                      <input
                        type="text"
                        className="h-6 w-full rounded border bg-background px-1 text-[10px]"
                        placeholder="Caption (optional)"
                        value={photo.caption ?? ""}
                        onChange={(e) => setPhotoCaption(photo.id, e.target.value)}
                        title="Optional caption printed beside this certificate"
                      />
                      <label className="block cursor-pointer">
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="hidden"
                          onChange={(e) => { const f = e.target.files?.[0]; if (f) replaceCertPhoto(photo.id, f); e.currentTarget.value = ""; }}
                        />
                        <span className="inline-flex h-6 w-full cursor-pointer items-center justify-center rounded border bg-background text-[10px] font-medium hover:bg-muted">Replace</span>
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" onClick={backToPrevious} disabled={saving || step === 1}><ArrowLeft className="mr-2 h-4 w-4" /> Previous Page</Button>
          <Button onClick={() => void proceedToNext()} disabled={saving}>
            Next <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  // ═══ STEP 2 — SECTIONS 1-4 ═══
  function renderStep2() {
    return (
      <div className="space-y-4">
        {/* ─── 1. RESULT AND CONCLUSION ─── */}
        {!form.hiddenSections.includes("resultConclusion") ? (
        <Card>
          <CardHeader className="!flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">1. Result and Conclusion</CardTitle>
            <RemoveSectionButton
              label={BORESCOPE_SECTION_LABELS.resultConclusion}
              onClick={() => updateForm({ hiddenSections: [...form.hiddenSections, "resultConclusion"] })}
            />
          </CardHeader>
          <CardContent className="space-y-2">
            <RichTextArea
              value={form.resultConclusion}
              onChange={(v) => updateForm({ resultConclusion: v })}
              placeholder="Enter the result and conclusion"
              rows={7}
              showAlignButtons
            />
            <p className="text-xs text-muted-foreground">
              Write your own result and conclusion — nothing is prefilled. Bold, italic, underline, highlight, text colour and alignment are supported. The text is preserved in the review preview, the PDF and the saved report.
            </p>
          </CardContent>
        </Card>
        ) : null}

        {/* ─── 2. OBSERVATION ─── */}
        {!form.hiddenSections.includes("observation") ? (
        <Card>
          <CardHeader className="!flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">2. Observation</CardTitle>
            <RemoveSectionButton
              label={BORESCOPE_SECTION_LABELS.observation}
              onClick={() => updateForm({ hiddenSections: [...form.hiddenSections, "observation"] })}
            />
          </CardHeader>
          <CardContent className="space-y-2">
            <RichTextArea
              value={form.observation}
              onChange={(v) => updateForm({ observation: v })}
              placeholder="Enter observations (multiple lines and paragraphs are supported)"
              rows={6}
              showAlignButtons
            />
          </CardContent>
        </Card>
        ) : null}

        {/* ─── 3. TUBE DETAILS — FIXED labels + editable values ─── */}
        {!form.hiddenSections.includes("tubeDetails") ? (
        <Card>
          <CardHeader className="!flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">3. Tube Details</CardTitle>
            <RemoveSectionButton
              label={BORESCOPE_SECTION_LABELS.tubeDetails}
              onClick={() => updateForm({ hiddenSections: [...form.hiddenSections, "tubeDetails"] })}
            />
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border text-sm">
                <tbody>
                  {BORESCOPE_TUBE_DETAIL_FIELDS.map((f) => (
                    <tr key={f.key}>
                      {/* FIXED field label — read-only, never editable */}
                      <td className="w-56 select-none border bg-[#f1f4f9] px-3 py-2 text-sm font-semibold">{f.label}</td>
                      <td className="border px-1 py-1">
                        {BORESCOPE_TUBE_DETAIL_INT_KEYS.has(f.key) ? (
                          /* Tube Count (No. of Tubes / Inspected Tubes) —
                             WHOLE NUMBERS ONLY (client request): digits are
                             filtered in, alphabetic characters can never be
                             entered and no zero is auto-inserted while
                             typing — an empty cell stays empty. */
                          <Input
                            value={form.tubeDetails[f.key]}
                            onChange={(e) => updateForm({ tubeDetails: { ...form.tubeDetails, [f.key]: e.target.value.replace(/[^0-9]/g, "") } })}
                            inputMode="numeric"
                            className="h-8 text-sm"
                            placeholder="Whole numbers only"
                            title="Numeric input only — whole numbers; letters are not accepted"
                          />
                        ) : BORESCOPE_TUBE_DETAIL_DECIMAL_KEYS.has(f.key) ? (
                          /* Tube Length — numeric value with the FIXED unit
                             "m" (metres) displayed beside the input: the unit
                             can be neither changed nor deleted, and the bare
                             number is stored separately from the unit. */
                          <div className="flex items-center gap-1.5">
                            <Input
                              value={form.tubeDetails[f.key]}
                              onChange={(e) => updateForm({ tubeDetails: { ...form.tubeDetails, [f.key]: filterDecimal(e.target.value) } })}
                              inputMode="decimal"
                              className="h-8 text-sm"
                              placeholder="Numeric value"
                              title="Numeric input only — the fixed unit m (metres) cannot be changed or deleted"
                            />
                            <span className="select-none text-sm font-semibold text-zinc-600">m</span>
                          </div>
                        ) : f.key === "tubeMoc" ? (
                          /* Tube MOC — the shared three-option MOC picker;
                             a custom entry is stored verbatim and printed as
                             typed in the editor, preview, PDF and Word. */
                          <MocSelect
                            value={form.tubeDetails[f.key]}
                            onChange={(v) => updateForm({ tubeDetails: { ...form.tubeDetails, [f.key]: v } })}
                          />
                        ) : (
                          <Input
                            value={form.tubeDetails[f.key]}
                            onChange={(e) => updateForm({ tubeDetails: { ...form.tubeDetails, [f.key]: e.target.value } })}
                            className="h-8 text-sm"
                            placeholder={`Enter ${f.label.toLowerCase()}`}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              The field labels are fixed (they cannot be renamed, deleted or modified) — only the value cells accept input.
            </p>
          </CardContent>
        </Card>
        ) : null}

        {/* ─── 4. INSPECTION INSTRUMENT USED — FIXED labels + editable values ─── */}
        {!form.hiddenSections.includes("instrumentUsed") ? (
        <Card>
          <CardHeader className="!flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">4. Inspection Instrument Used</CardTitle>
            <RemoveSectionButton
              label={BORESCOPE_SECTION_LABELS.instrumentUsed}
              onClick={() => updateForm({ hiddenSections: [...form.hiddenSections, "instrumentUsed"] })}
            />
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border text-sm">
                <tbody>
                  {BORESCOPE_INSTRUMENT_FIELDS.map((f) => (
                    <tr key={f.key}>
                      <td className="w-56 select-none border bg-[#f1f4f9] px-3 py-2 text-sm font-semibold">{f.label}</td>
                      <td className="border px-1 py-1">
                        {BORESCOPE_INSTRUMENT_DECIMAL_KEYS.has(f.key) ? (
                          /* Length — NUMERIC ONLY with the FIXED unit "m"
                             (metres) shown beside the input (client request):
                             digits and a decimal point only, no alphabetic
                             characters; the unit can neither be changed nor
                             deleted and the bare number is stored. */
                          <div className="flex items-center gap-1.5">
                            <Input
                              value={form.instrument[f.key]}
                              onChange={(e) => updateForm({ instrument: { ...form.instrument, [f.key]: filterDecimal(e.target.value) } })}
                              inputMode="decimal"
                              className="h-8 text-sm"
                              placeholder="Numeric value"
                              title="Numeric input only — the fixed unit m (metres) cannot be changed or deleted"
                            />
                            <span className="select-none text-sm font-semibold text-zinc-600">m</span>
                          </div>
                        ) : (
                          <Input
                            value={form.instrument[f.key]}
                            onChange={(e) => updateForm({ instrument: { ...form.instrument, [f.key]: e.target.value } })}
                            className="h-8 text-sm"
                            placeholder={`Enter ${f.label.toLowerCase()}`}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              The field labels are fixed — only the value cells accept input.
            </p>
          </CardContent>
        </Card>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" onClick={backToPrevious} disabled={saving}><ArrowLeft className="mr-2 h-4 w-4" /> Previous Page</Button>
          <Button onClick={() => void proceedToNext()} disabled={saving}>
            Next <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  // ═══ STEP 3 — SECTION 5 (TUBE LAYOUT) ═══
  // The former §6 "Borescope Report — Tube Sections" per-tube editor was
  // REMOVED at the client's request (2026-12-21) — heading, inputs, table and
  // Add controls are gone, and the report generators no longer emit that
  // section either. General inspection photographs live on step 1.
  function renderStep3() {
    return (
      <div className="space-y-4">
        {/* ─── 5. PHOTOGRAPHS – TUBE LAYOUT ─── */}
        {!form.hiddenSections.includes("tubeLayoutPhotos") ? (
        <Card>
          <CardHeader className="!flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">5. Photographs – Tube Layout</CardTitle>
            <RemoveSectionButton
              label={BORESCOPE_SECTION_LABELS.tubeLayoutPhotos}
              onClick={() => updateForm({ hiddenSections: [...form.hiddenSections, "tubeLayoutPhotos"] })}
            />
          </CardHeader>
          <CardContent className="space-y-3">
            <div
              tabIndex={0}
              onPaste={(e) => {
                const files = extractUploadableFiles(e.clipboardData);
                if (!files.length) return;
                e.preventDefault();
                onLayoutFiles(files);
              }}
              className="border-2 border-dashed border-zinc-300 rounded-md p-6 text-center cursor-pointer hover:border-amber-400 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50"
              onDragOver={(e) => { e.preventDefault(); }}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files) onLayoutFiles(e.dataTransfer.files);
              }}
              onClick={() => {
                const input = document.createElement("input");
                input.type = "file";
                input.accept = "image/jpeg,image/png,image/webp,image/gif";
                input.onchange = (e) => {
                  const target = e.target as HTMLInputElement;
                  if (target.files) onLayoutFiles(target.files);
                };
                input.click();
              }}
            >
              <Camera className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                Drag and drop the tube layout photograph here, or click to select a file from your computer
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                ONE image — JPEG, PNG, WebP, GIF — max 10 MB — printed aspect-preserved on its own section page
              </p>
            </div>
            {layoutPhotoId && (
              <div className="max-w-xs border rounded-md overflow-hidden">
                <div className="relative aspect-video bg-zinc-100">
                  <AuthImage
                    src={editingId ? `/api/borescope/${editingId}/photos/${layoutPhotoId.id}` : ""}
                    alt="Tube layout"
                    className="w-full h-full object-contain"
                  />
                  <button
                    onClick={() => void removePhoto("TUBE_LAYOUT", layoutPhotoId.id)}
                    className="absolute top-1 right-1 bg-red-600 text-white rounded-full p-1 hover:bg-red-700 z-10"
                    title="Remove tube layout photograph"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <p className="p-1.5 text-[10px] text-muted-foreground truncate" title={layoutPhotoId.fileName}>
                  {layoutPhotoId.fileName}
                </p>
              </div>
            )}
            <p className="text-xs text-muted-foreground">Uploading again replaces the tube layout photograph.</p>
          </CardContent>
        </Card>
        ) : null}

        {/* ── Removed sections (restore) ──
            Sections removed with the − control come back from here — the
            saved data was never touched, so restoring shows exactly what
            was typed. Shown only when something is actually removed. */}
        {BORESCOPE_REMOVABLE_SECTIONS.some((s) => form.hiddenSections.includes(s.key)) ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Removed sections</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {BORESCOPE_REMOVABLE_SECTIONS.filter((s) => form.hiddenSections.includes(s.key)).map((r) => (
                <Button
                  key={r.key}
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => updateForm({ hiddenSections: form.hiddenSections.filter((k) => k !== r.key) })}
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Restore &ldquo;{r.label}&rdquo;
                </Button>
              ))}
            </CardContent>
          </Card>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" onClick={backToPrevious} disabled={saving}><ArrowLeft className="mr-2 h-4 w-4" /> Previous Page</Button>
          <Button onClick={() => { void saveTableNow("Tube Layout").then(() => openReview()); }} disabled={saving || !!savingTable}>
            <FileCheck2 className="mr-2 h-4 w-4" /> Open Preview &amp; Review
          </Button>
          {report && (
            <Button variant="outline" onClick={openReview}>
              <RefreshCw className="mr-2 h-4 w-4" /> Review Report
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="flex items-center justify-center p-16 text-sm text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…</div>;
  }

  return (
    <div className="space-y-4">
      {/* ── application-wide autosave status (client request) ── */}
      <div className="fixed right-4 top-16 z-50">
        <AutosaveStatus status={autosave.status} lastSavedAt={autosave.lastSavedAt} onRetry={autosave.retry} />
      </div>
      <div>
        <Button variant="ghost" size="sm" onClick={() => { goToMyDashboard(); setView("pipeline-reports"); }}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <div className="mt-2 flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-bold tracking-tight">
            {selectedBorescopeReportId ? "Edit Borescope Inspection Report" : "New Borescope Inspection Report"}
          </h1>
          <Badge variant="outline" className="border-amber-500 text-amber-700 text-xs">
            Borescope Inspection Report
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Cover page, automatic table of contents, the two fixed-label tables, the tube layout photograph and the inspection photograph gallery — in the reference document's order.
        </p>
      </div>

      {/* ─── Step indicator — the SAME circular presentation as the other modules ─── */}
      <div className="flex items-center gap-2 rounded-md border bg-muted/30 p-3 flex-wrap">
        <ClickableSteps
          steps={BORESCOPE_STEPS.map((label, i) => ({ num: i + 1, label }))}
          step={step}
          onSelect={setStep}
        />
        <span className="ml-auto text-xs text-muted-foreground">
          Step {step} of {BORESCOPE_STEPS.length} — {BORESCOPE_STEPS[step - 1]}
        </span>
      </div>

      {approvedAt && (
        <p className="text-xs text-emerald-700">
          Approved{approvedAt ? ` on ${new Date(approvedAt).toLocaleString()}` : ""} — editing creates a new revision (Changes Pending Review).
        </p>
      )}

      {error && step !== 1 && <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {step === 1 && renderStep1()}
      {step === 2 && renderStep2()}
      {step === 3 && renderStep3()}
    </div>
  );
}
