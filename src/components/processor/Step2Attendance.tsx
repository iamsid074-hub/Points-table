"use client";

import { useState, useRef } from "react";
import {
  Upload,
  Plus,
  Save,
  Users,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
} from "lucide-react";
import type { MatchWorkspacePayload } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

interface EditableAttendanceRow {
  id?: string;
  slotNumber: string;
  playerIgn: string;
  externalPlayerId: string;
  isSubstitute: boolean;
}

export function Step2Attendance({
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
  const [rows, setRows] = useState<EditableAttendanceRow[]>(
    workspace.attendanceRecords.map((a) => ({
      id: a.id,
      slotNumber: a.slotNumber === null ? "" : String(a.slotNumber),
      playerIgn: a.playerIgn,
      externalPlayerId: a.externalPlayerId ?? "",
      isSubstitute: a.isSubstitute,
    }))
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [expandedSlots, setExpandedSlots] = useState<Record<string, boolean>>({});

  const toggleSlot = (slotId: string) => {
    setExpandedSlots((prev) => ({ ...prev, [slotId]: !prev[slotId] }));
  };

  const isPublished = workspace.match.status === "published";
  const attendanceUploads = workspace.uploads.filter(
    (u) => u.kind === "attendance"
  );

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("kind", "attendance");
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
          data.workspace.attendanceRecords.map(
            (a: MatchWorkspacePayload["attendanceRecords"][number]) => ({
              id: a.id,
              slotNumber: a.slotNumber === null ? "" : String(a.slotNumber),
              playerIgn: a.playerIgn,
              externalPlayerId: a.externalPlayerId ?? "",
              isSubstitute: a.isSubstitute,
            })
          )
        );
      }
      notify(
        first?.notes || "Attendance file uploaded.",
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
          playerIgn: r.playerIgn.trim(),
          externalPlayerId: r.externalPlayerId.trim() || null,
          isSubstitute: r.isSubstitute,
        };
      });

      const res = await fetch(`/api/matches/${workspace.match.id}/attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: payloadRows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");

      onWorkspaceUpdate(data.workspace);
      setRows(
        data.workspace.attendanceRecords.map(
          (a: MatchWorkspacePayload["attendanceRecords"][number]) => ({
            id: a.id,
            slotNumber: a.slotNumber === null ? "" : String(a.slotNumber),
            playerIgn: a.playerIgn,
            externalPlayerId: a.externalPlayerId ?? "",
            isSubstitute: a.isSubstitute,
          })
        )
      );
      notify(
        `Saved ${data.workspace.attendanceRecords.length} attendance record(s).`,
        "ok"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Save failed", "bad");
    } finally {
      setSaving(false);
    }
  };

  const slotMap = new Map(
    workspace.slotAllocations.map((s) => [s.slotNumber, s])
  );

  const groupedTeams = workspace.slotAllocations.map((slot) => ({
    slot,
    players: workspace.attendanceRecords.filter(
      (a) => a.slotAllocationId === slot.id || a.slotNumber === slot.slotNumber
    ),
  }));
  const unassignedPlayers = workspace.attendanceRecords.filter(
    (a) => a.slotNumber === null || !slotMap.has(a.slotNumber)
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
            attendanceUploads.length > 0 && !uploading
              ? "bg-gradient-to-b from-emerald-400 to-emerald-600 shadow-[0_14px_34px_-6px_rgba(16,185,129,0.55),inset_0_1px_1px_rgba(255,255,255,0.4)] ring-1 ring-emerald-500/30 hover:shadow-[0_18px_40px_-6px_rgba(16,185,129,0.68)]"
              : "bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] shadow-[0_14px_34px_-6px_rgba(124,58,237,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)] ring-1 ring-purple-500/30 hover:shadow-[0_18px_40px_-6px_rgba(124,58,237,0.68)]"
          }`}
        >
          {uploading ? (
            <>
              <Upload className="h-4 w-4 animate-bounce" />
              Extracting Attendance...
            </>
          ) : attendanceUploads.length > 0 ? (
            <>
              <CheckCircle2 className="h-5 w-5 stroke-[2.25]" />
              Uploaded
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              Upload Player Attendance Sheet
            </>
          )}
        </button>

        {attendanceUploads.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {attendanceUploads.map((u) => (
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

      {/* Team Cards / Editable List (shown when attendance records exist) */}
      {rows.length > 0 && (
        <div className="rounded-[28px] border border-purple-200/75 bg-white/85 backdrop-blur-2xl shadow-[0_18px_45px_-14px_rgba(124,58,237,0.14)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-purple-200/75 px-5 py-4 bg-purple-50/40">
            <div className="inline-flex rounded-full bg-purple-100/70 p-1 border border-purple-200/75">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "cards"
                    ? "bg-accent text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Team Cards ({groupedTeams.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "table"
                    ? "bg-accent text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Edit Players ({rows.length})
              </button>
            </div>

            {viewMode === "table" && !isPublished && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setRows((prev) => [
                      ...prev,
                      {
                        slotNumber: "1",
                        playerIgn: "",
                        externalPlayerId: "",
                        isSubstitute: false,
                      },
                    ])
                  }
                  className="btn-secondary text-xs py-1.5 px-3"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Player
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

          {viewMode === "cards" ? (
            <div className="p-5 space-y-5">
              {unassignedPlayers.length > 0 && (
                <div className="rounded-2xl border border-bad/30 bg-red-50/70 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-red-700 mb-2">
                    <AlertTriangle className="h-4 w-4" />
                    Unknown or Missing Slot Assignments ({unassignedPlayers.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {unassignedPlayers.map((p) => (
                      <span
                        key={p.id}
                        className="rounded-full bg-white border border-purple-200/75 px-3 py-1 text-xs text-red-700"
                      >
                        {p.playerIgn || "BLANK"} (slot: {p.slotNumber ?? "missing"})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 items-start">
                {groupedTeams.map(({ slot, players }) => {
                  const isOpen = Boolean(expandedSlots[slot.id]);
                  return (
                    <div
                      key={slot.id}
                      className="rounded-2xl bg-purple-50/40 border border-purple-200/75 transition-all duration-200 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSlot(slot.id)}
                        className="w-full flex items-center justify-between gap-2 p-4 text-left hover:bg-purple-50/80 transition-colors active:scale-[0.99]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-lg bg-purple-100 border border-purple-200/75 px-1.5 text-xs font-mono font-semibold text-[#6D28D9]">
                              #{slot.slotNumber ?? "?"}
                            </span>
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {slot.teamName}
                            </span>
                          </div>
                          {slot.groupLabel && (
                            <div className="text-[11px] text-slate-500 mt-1 pl-8">
                              {slot.groupLabel}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="inline-flex items-center gap-1 rounded-full bg-white border border-purple-200/75 px-2 py-0.5 text-[11px] text-slate-700">
                            <Users className="h-3 w-3 text-accent" />
                            {players.length}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                              isOpen ? "rotate-180 text-[#6D28D9]" : ""
                            }`}
                          />
                        </div>
                      </button>

                      {isOpen && (
                        <div className="px-4 pb-4 pt-1 border-t border-purple-200/75">
                          {players.length === 0 ? (
                            <div className="rounded-xl bg-white/80 border border-dashed border-purple-200/75 p-3 text-xs text-slate-400 text-center">
                              No players checked in
                            </div>
                          ) : (
                            <ul className="space-y-1.5">
                              {players.map((p) => (
                                <li
                                  key={p.id}
                                  className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-1.5 text-xs border border-purple-200/75 shadow-sm"
                                >
                                  <span className="font-medium text-slate-900 truncate">
                                    {p.playerIgn}
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {p.isSubstitute && (
                                      <span className="rounded-full bg-amber-50 border border-purple-200/75 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                                        SUB
                                      </span>
                                    )}
                                    {p.validationFlags.length > 0 && (
                                      <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                                    )}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-black/15">
              {rows.map((r, idx) => {
                const saved = workspace.attendanceRecords[idx];
                const linkedTeam =
                  r.slotNumber.trim() !== ""
                    ? slotMap.get(Number.parseInt(r.slotNumber, 10))
                    : undefined;
                return (
                  <div
                    key={r.id ?? `att-${idx}`}
                    className="p-4 md:px-5 md:py-3 hover:bg-purple-50/40 transition-colors"
                  >
                    <div className="flex flex-col gap-2.5 md:grid md:grid-cols-[84px_1fr_140px_96px_180px] md:items-center md:gap-3">
                      <div className="flex items-center gap-2.5 md:contents">
                        <div className="w-20 shrink-0 md:w-auto">
                          <input
                            type="number"
                            disabled={isPublished}
                            value={r.slotNumber}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? { ...row, slotNumber: e.target.value }
                                    : row
                                )
                              )
                            }
                            className="control-input py-2 text-center font-mono font-semibold"
                            placeholder="#"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <input
                            type="text"
                            disabled={isPublished}
                            value={r.playerIgn}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? { ...row, playerIgn: e.target.value }
                                    : row
                                )
                              )
                            }
                            className="control-input py-2 font-medium"
                            placeholder="Player IGN"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2.5 md:contents">
                        <div className="flex-1 md:flex-none">
                          <input
                            type="text"
                            disabled={isPublished}
                            value={r.externalPlayerId}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? { ...row, externalPlayerId: e.target.value }
                                    : row
                                )
                              )
                            }
                            className="control-input py-2 font-mono text-xs"
                            placeholder="PID-..."
                          />
                        </div>

                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 shrink-0 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={isPublished}
                            checked={r.isSubstitute}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? { ...row, isSubstitute: e.target.checked }
                                    : row
                                )
                              )
                            }
                            className="rounded border-purple-300 text-accent"
                          />
                          Sub
                        </label>

                        <div className="flex justify-end shrink-0">
                          {saved && saved.validationFlags.length > 0 ? (
                            <StatusBadge
                              tone={
                                saved.validationFlags[0].severity === "error"
                                  ? "bad"
                                  : "warn"
                              }
                              icon={
                                saved.validationFlags[0].severity === "error"
                                  ? "bad"
                                  : "warn"
                              }
                              label={saved.validationFlags[0].message}
                            />
                          ) : linkedTeam ? (
                            <StatusBadge
                              tone="ok"
                              icon="ok"
                              label={linkedTeam.teamName}
                            />
                          ) : (
                            <StatusBadge tone="bad" icon="bad" label="Unknown slot" />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-end border-t border-purple-200/75 px-5 py-3.5 bg-purple-50/40">
            <button type="button" onClick={onNext} className="btn-primary">
              Continue to Results
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
