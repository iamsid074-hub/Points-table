"use client";

import { useState, useRef } from "react";
import {
  Upload,
  Plus,
  Save,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import type { MatchWorkspacePayload } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

interface EditableSlotRow {
  id?: string;
  slotNumber: string;
  teamName: string;
  teamLogoUrl: string;
  groupLabel: string;
}

export function Step1SlotAllocation({
  workspace,
  onWorkspaceUpdate,
  onNext,
  notify,
}: {
  workspace: MatchWorkspacePayload;
  onWorkspaceUpdate: (ws: MatchWorkspacePayload) => void;
  onNext: () => void;
  notify: (msg: string, tone?: "ok" | "warn" | "bad") => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<EditableSlotRow[]>(
    workspace.slotAllocations.map((s) => ({
      id: s.id,
      slotNumber: s.slotNumber === null ? "" : String(s.slotNumber),
      teamName: s.teamName,
      teamLogoUrl: s.teamLogoUrl ?? "",
      groupLabel: s.groupLabel ?? "",
    }))
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const slotUploads = workspace.uploads.filter(
    (u) => u.kind === "slot_allocation"
  );
  const isPublished = workspace.match.status === "published";

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("kind", "slot_allocation");
      formData.append("file", file);
      const res = await fetch(`/api/matches/${workspace.match.id}/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      const first = data.results?.[0];
      if (data.workspace) {
        onWorkspaceUpdate(data.workspace);
        setRows(
          data.workspace.slotAllocations.map(
            (s: MatchWorkspacePayload["slotAllocations"][number]) => ({
              id: s.id,
              slotNumber: s.slotNumber === null ? "" : String(s.slotNumber),
              teamName: s.teamName,
              teamLogoUrl: s.teamLogoUrl ?? "",
              groupLabel: s.groupLabel ?? "",
            })
          )
        );
      }
      notify(
        first?.notes || "Slot allocation file uploaded.",
        first?.rowsCount > 0 ? "ok" : "warn"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Upload failed", "bad");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payloadRows = rows.map((r) => {
        const parsed =
          r.slotNumber.trim() === "" ? null : Number.parseInt(r.slotNumber, 10);
        return {
          id: r.id,
          slotNumber: parsed !== null && Number.isFinite(parsed) ? parsed : null,
          teamName: r.teamName.trim(),
          teamLogoUrl: r.teamLogoUrl.trim() || null,
          groupLabel: r.groupLabel.trim() || null,
        };
      });

      const res = await fetch(`/api/matches/${workspace.match.id}/slots`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: payloadRows, createNewVersion: false }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");

      onWorkspaceUpdate(data.workspace);
      setRows(
        data.workspace.slotAllocations.map(
          (s: MatchWorkspacePayload["slotAllocations"][number]) => ({
            id: s.id,
            slotNumber: s.slotNumber === null ? "" : String(s.slotNumber),
            teamName: s.teamName,
            teamLogoUrl: s.teamLogoUrl ?? "",
            groupLabel: s.groupLabel ?? "",
          })
        )
      );
      notify(
        `Saved ${data.workspace.slotAllocations.length} slot assignment(s).`,
        "ok"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Save failed", "bad");
    } finally {
      setSaving(false);
    }
  };

  const errorCount = workspace.slotAllocations.reduce(
    (acc, s) => acc + s.validationFlags.filter((f) => f.severity === "error").length,
    0
  );

  return (
    <div className="space-y-6">
      {/* Single Clean Fluid-Glass Upload Card */}
      <div className="rounded-[28px] border border-purple-200/75 bg-white/80 p-8 backdrop-blur-2xl shadow-[0_20px_50px_-14px_rgba(124,58,237,0.16),inset_0_1px_1px_rgba(255,255,255,0.9)] flex flex-col items-center justify-center gap-4 text-center">
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv,.pdf,.jpg,.jpeg,.png"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleUpload(file);
          }}
        />

        <button
          type="button"
          disabled={isPublished || uploading}
          onClick={() => !isPublished && fileRef.current?.click()}
          className={`inline-flex items-center justify-center gap-2.5 rounded-full px-8 py-4 text-base font-semibold tracking-tight text-white transition-all duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.96] disabled:opacity-50 ${
            slotUploads.length > 0 && !uploading
              ? "bg-gradient-to-b from-emerald-400 to-emerald-600 shadow-[0_14px_34px_-6px_rgba(16,185,129,0.55),inset_0_1px_1px_rgba(255,255,255,0.4)] ring-1 ring-emerald-500/30 hover:shadow-[0_18px_40px_-6px_rgba(16,185,129,0.68)]"
              : "bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] shadow-[0_14px_34px_-6px_rgba(124,58,237,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)] ring-1 ring-purple-500/30 hover:shadow-[0_18px_40px_-6px_rgba(124,58,237,0.68)]"
          }`}
        >
          {uploading ? (
            <>
              <Upload className="h-4 w-4 animate-bounce" />
              Extracting Slots...
            </>
          ) : slotUploads.length > 0 ? (
            <>
              <CheckCircle2 className="h-5 w-5 stroke-[2.25]" />
              Uploaded
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              Upload Slot Allocation Sheet
            </>
          )}
        </button>

        {slotUploads.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {slotUploads.map((u) => (
              <a
                key={u.id}
                href={`/api/uploads/${u.id}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-purple-50 border border-purple-200/75 px-3 py-1 text-xs text-purple-800 hover:bg-purple-100 transition-colors"
              >
                <span className="truncate max-w-[200px]">{u.originalFilename}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Smart Responsive Slots List (no Action column, zero text cut-off) */}
      {rows.length > 0 && (
        <div className="rounded-[28px] border border-purple-200/75 bg-white/85 backdrop-blur-2xl shadow-[0_18px_45px_-14px_rgba(124,58,237,0.14)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-purple-200/75 px-5 py-4 bg-purple-50/40">
            <div className="flex items-center gap-2.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Extracted Slots ({rows.length})
              </h3>
              {errorCount > 0 ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> {errorCount} issue(s)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Valid
                </span>
              )}
            </div>
            {!isPublished && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setRows((prev) => [
                      ...prev,
                      {
                        slotNumber: String(prev.length + 1),
                        teamName: "",
                        teamLogoUrl: "",
                        groupLabel: "",
                      },
                    ])
                  }
                  className="btn-secondary text-xs py-1.5 px-3"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Row
                </button>
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saving}
                  className="btn-primary text-xs py-1.5 px-4"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            )}
          </div>

          {/* Desktop column labels */}
          <div className="hidden md:grid md:grid-cols-[84px_1fr_140px_180px] gap-3 border-b border-purple-200/75 bg-purple-50/60 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <div>Slot</div>
            <div>Official Team Name</div>
            <div>Group</div>
            <div className="text-right">Status</div>
          </div>

          <div className="divide-y divide-black/15">
            {rows.map((row, idx) => {
              const savedMatch = workspace.slotAllocations[idx];
              const flags = savedMatch?.validationFlags ?? [];
              return (
                <div
                  key={row.id ?? `new-${idx}`}
                  className="p-4 md:px-5 md:py-3 hover:bg-purple-50/40 transition-colors"
                >
                  <div className="flex flex-col gap-2.5 md:grid md:grid-cols-[84px_1fr_140px_180px] md:items-center md:gap-3">
                    {/* Row 1 on mobile: Slot + Full Team Name */}
                    <div className="flex items-center gap-2.5 md:contents">
                      <div className="w-20 shrink-0 md:w-auto">
                        <input
                          type="number"
                          disabled={isPublished}
                          value={row.slotNumber}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, slotNumber: e.target.value } : r
                              )
                            )
                          }
                          className="control-input py-2 text-center font-mono font-semibold"
                          placeholder="#"
                          aria-label="Slot ID"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <input
                          type="text"
                          disabled={isPublished}
                          value={row.teamName}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, teamName: e.target.value } : r
                              )
                            )
                          }
                          className="control-input py-2 font-medium"
                          placeholder="Official Team Name"
                          aria-label="Official Team Name"
                        />
                      </div>
                    </div>

                    {/* Row 2 on mobile: Group + Validation Status */}
                    <div className="flex items-center justify-between gap-2.5 md:contents">
                      <div className="flex-1 md:flex-none">
                        <input
                          type="text"
                          disabled={isPublished}
                          value={row.groupLabel}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, groupLabel: e.target.value } : r
                              )
                            )
                          }
                          className="control-input py-2 text-sm"
                          placeholder="Group"
                          aria-label="Group"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2 shrink-0">
                        {flags.length === 0 ? (
                          <StatusBadge tone="ok" icon="ok" label="Valid" />
                        ) : (
                          <div className="flex flex-wrap justify-end gap-1">
                            {flags.map((f, fi) => (
                              <StatusBadge
                                key={fi}
                                tone={f.severity === "error" ? "bad" : "warn"}
                                icon={f.severity === "error" ? "bad" : "warn"}
                                label={f.message}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end border-t border-purple-200/75 px-5 py-3.5 bg-purple-50/40">
            <button type="button" onClick={onNext} className="btn-primary">
              Continue to Attendance
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
