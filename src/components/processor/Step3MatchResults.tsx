"use client";

import { useState, useRef } from "react";
import { ImagePlus, ExternalLink, CheckCircle2, X, ChevronDown } from "lucide-react";
import type { MatchWorkspacePayload } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

export function Step3MatchResults({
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
  const [uploading, setUploading] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isPublished = workspace.match.status === "published";
  const screenshots = workspace.uploads.filter(
    (u) => u.kind === "match_result_screenshot"
  );

  const handleMultiUpload = async (files: FileList) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("kind", "match_result_screenshot");
      Array.from(files).forEach((file) => formData.append("files", file));

      const res = await fetch(`/api/matches/${workspace.match.id}/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Screenshot upload failed");

      if (data.workspace) onWorkspaceUpdate(data.workspace);
      const anyNeedsProvider = (data.results ?? []).some(
        (r: { extractionStatus: string }) =>
          r.extractionStatus === "needs_provider"
      );
      notify(
        anyNeedsProvider
          ? "Screenshots saved to private storage. No external OCR provider configured."
          : `Processed ${data.results?.length ?? 0} screenshot(s).`,
        anyNeedsProvider ? "warn" : "ok"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Upload failed", "bad");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDeleteUpload = async (uploadId: string) => {
    try {
      const res = await fetch(`/api/uploads/${uploadId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      if (data.workspace) onWorkspaceUpdate(data.workspace);
      notify("Screenshot removed.", "ok");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Delete failed", "bad");
    }
  };

  return (
    <div className="space-y-6">
      {/* Single Clean Fluid-Glass Upload Card */}
      <div className="rounded-[28px] border border-purple-200/75 bg-white/80 p-8 backdrop-blur-2xl shadow-[0_20px_50px_-14px_rgba(124,58,237,0.16),inset_0_1px_1px_rgba(255,255,255,0.9)] flex flex-col items-center justify-center gap-4 text-center">
        <input
          ref={fileRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              void handleMultiUpload(e.target.files);
            }
          }}
        />

        <button
          type="button"
          disabled={isPublished || uploading}
          onClick={() => !isPublished && fileRef.current?.click()}
          className={`inline-flex items-center justify-center gap-2.5 rounded-full px-8 py-4 text-base font-semibold tracking-tight text-white transition-all duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.96] disabled:opacity-50 ${
            screenshots.length > 0 && !uploading
              ? "bg-gradient-to-b from-emerald-400 to-emerald-600 shadow-[0_14px_34px_-6px_rgba(16,185,129,0.55),inset_0_1px_1px_rgba(255,255,255,0.4)] ring-1 ring-emerald-500/30 hover:shadow-[0_18px_40px_-6px_rgba(16,185,129,0.68)]"
              : "bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] shadow-[0_14px_34px_-6px_rgba(124,58,237,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)] ring-1 ring-purple-500/30 hover:shadow-[0_18px_40px_-6px_rgba(124,58,237,0.68)]"
          }`}
        >
          {uploading ? (
            <>
              <ImagePlus className="h-4 w-4 animate-bounce" />
              Extracting Results...
            </>
          ) : screenshots.length > 0 ? (
            <>
              <CheckCircle2 className="h-5 w-5 stroke-[2.25]" />
              Uploaded ({screenshots.length})
            </>
          ) : (
            <>
              <ImagePlus className="h-4 w-4" />
              Upload Match Result Screenshots
            </>
          )}
        </button>

        {screenshots.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {screenshots.map((u) => (
              <div
                key={u.id}
                className="inline-flex items-center gap-1 rounded-full bg-purple-50 border border-purple-200/75 pl-3 pr-1.5 py-1 text-xs text-purple-800"
              >
                <a
                  href={`/api/uploads/${u.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-purple-950 transition-colors"
                >
                  <span className="truncate max-w-[180px]">{u.originalFilename}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
                {!isPublished && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteUpload(u.id)}
                    aria-label={`Remove ${u.originalFilename}`}
                    className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full text-purple-500 hover:bg-red-100 hover:text-red-700 transition-colors active:scale-90"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Extracted Results Grouped by Team (collapsible cards) */}
      {workspace.extractedResults.length > 0 && (() => {
        const mappingByExtId = new Map(
          workspace.mappings.map((m) => [m.extractedResultId, m])
        );
        const slotById = new Map(
          workspace.slotAllocations.map((s) => [s.id, s])
        );

        const groupsMap = new Map<
          string,
          {
            key: string;
            placement: number | null;
            teamName: string;
            rows: typeof workspace.extractedResults;
            totalKills: number;
          }
        >();

        for (const row of workspace.extractedResults) {
          const mapping = mappingByExtId.get(row.id);
          const slot = mapping?.slotAllocationId
            ? slotById.get(mapping.slotAllocationId)
            : undefined;
          const placement = row.squadPlacement;
          const key = slot
            ? `slot-${slot.id}`
            : placement !== null
            ? `place-${placement}`
            : "unassigned";
          const teamName =
            slot?.teamName ??
            (placement !== null ? `Squad #${placement}` : "Unassigned");

          const existing = groupsMap.get(key) ?? {
            key,
            placement,
            teamName,
            rows: [],
            totalKills: 0,
          };
          existing.rows.push(row);
          if (row.eliminations !== null) {
            existing.totalKills += row.eliminations;
          }
          if (existing.placement === null && placement !== null) {
            existing.placement = placement;
          }
          groupsMap.set(key, existing);
        }

        const groups = Array.from(groupsMap.values()).sort(
          (a, b) => (a.placement ?? 999) - (b.placement ?? 999)
        );

        return (
          <div className="rounded-[28px] border border-purple-200/75 bg-white/85 backdrop-blur-2xl shadow-[0_18px_45px_-14px_rgba(124,58,237,0.14)] overflow-hidden">
            <div className="flex items-center justify-between border-b border-purple-200/75 px-5 py-4 bg-purple-50/40">
              <h3 className="text-sm font-semibold text-slate-900">
                Extracted Teams ({groups.length}) · {workspace.extractedResults.length} Players
              </h3>
              <span className="text-xs text-slate-500">Tap team to expand</span>
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 items-start">
              {groups.map((grp) => {
                const isOpen = Boolean(expandedGroups[grp.key]);
                return (
                  <div
                    key={grp.key}
                    className="rounded-2xl bg-purple-50/40 border border-purple-200/75 overflow-hidden transition-all duration-200"
                  >
                    <button
                      type="button"
                      onClick={() => toggleGroup(grp.key)}
                      className="w-full flex items-center justify-between gap-2 p-4 text-left hover:bg-purple-50/80 transition-colors active:scale-[0.99]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-purple-100 border border-purple-200/75 px-1.5 text-xs font-mono font-bold text-[#6D28D9]">
                          {grp.placement !== null ? `#${grp.placement}` : "—"}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {grp.teamName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {grp.rows.length} player{grp.rows.length === 1 ? "" : "s"}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="rounded-full bg-emerald-50 border border-purple-200/75 px-2.5 py-0.5 text-xs font-mono font-semibold text-emerald-700">
                          {grp.totalKills} Kills
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                            isOpen ? "rotate-180 text-[#6D28D9]" : ""
                          }`}
                        />
                      </div>
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-4 pt-1 border-t border-purple-200/75 space-y-1.5">
                        {grp.rows.map((row) => (
                          <div
                            key={row.id}
                            className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs border border-purple-200/75 shadow-sm"
                          >
                            <span className="font-medium text-slate-900 truncate">
                              {row.ocrPlayerIgn ?? (
                                <span className="text-red-600 italic">UNREADABLE</span>
                              )}
                            </span>
                            <span className="font-mono shrink-0">
                              {row.eliminations === null ? (
                                <StatusBadge tone="bad" icon="warn" label="NULL" />
                              ) : (
                                <span className="font-semibold text-emerald-700">
                                  {row.eliminations} kills
                                </span>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end border-t border-purple-200/75 px-5 py-3.5 bg-purple-50/40">
              <button type="button" onClick={onNext} className="btn-primary">
                Continue to Reconcile
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
