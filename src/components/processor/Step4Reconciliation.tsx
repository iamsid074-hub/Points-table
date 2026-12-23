"use client";

import { useState } from "react";
import {
  RefreshCw,
  Check,
  X,
  UserCheck,
  AlertTriangle,
  Link2,
} from "lucide-react";
import type { MatchWorkspacePayload } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

export function Step4Reconciliation({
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
  const [filter, setFilter] = useState<"attention" | "all" | "confirmed">(
    "attention"
  );
  const [running, setRunning] = useState(false);
  const [manualSelect, setManualSelect] = useState<Record<string, string>>({});
  const [aliasToggle, setAliasToggle] = useState<Record<string, boolean>>({});
  const [elimDraft, setElimDraft] = useState<Record<string, string>>({});
  const [activeSlice, setActiveSlice] = useState<string | null>(null);

  const isPublished = workspace.match.status === "published";
  const { summary } = workspace;

  const extById = new Map(workspace.extractedResults.map((e) => [e.id, e]));
  const attById = new Map(workspace.attendanceRecords.map((a) => [a.id, a]));
  const slotById = new Map(workspace.slotAllocations.map((s) => [s.id, s]));

  const runReconciliation = async () => {
    setRunning(true);
    try {
      const res = await fetch(`/api/matches/${workspace.match.id}/reconcile`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reconciliation failed");
      onWorkspaceUpdate(data.workspace);
      notify("Deterministic reconciliation complete.", "ok");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed", "bad");
    } finally {
      setRunning(false);
    }
  };

  const resolveMapping = async (params: {
    extractedResultId: string;
    action: "confirm" | "reject" | "manual_map";
    attendanceRecordId?: string | null;
    saveAsAlias?: boolean;
  }) => {
    try {
      const res = await fetch(
        `/api/matches/${workspace.match.id}/mappings/resolve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(params),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Resolution failed");
      onWorkspaceUpdate(data.workspace);
      notify(`Player mapping updated (${params.action}).`, "ok");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Error", "bad");
    }
  };

  const saveEliminationValue = async (extractedResultId: string) => {
    const raw = elimDraft[extractedResultId];
    if (raw === undefined || raw.trim() === "") return;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed) || parsed < 0) return;

    try {
      const res = await fetch(`/api/matches/${workspace.match.id}/extracted`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          extractedResultId,
          eliminations: parsed,
          reason: "Verified missing elimination value in reconciliation control room",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      onWorkspaceUpdate(data.workspace);
      notify(`Eliminations set to ${parsed}.`, "ok");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Update failed", "bad");
    }
  };

  const exactTotal =
    summary.exactIdentityMatches +
    summary.caseInsensitiveMatches +
    summary.aliasMatches;

  const statusLabel =
    summary.processingStatus === "ready_to_approve"
      ? "Ready"
      : summary.processingStatus === "published"
      ? "Published"
      : summary.processingStatus === "idle"
      ? "Idle"
      : "Review";

  const chartMetrics = [
    { label: "Total Extracted", value: summary.totalExtractedRecords, color: "#7C3AED", textTone: "text-slate-900" },
    { label: "Exact Matches", value: exactTotal, color: "#10B981", textTone: "text-emerald-700" },
    { label: "Suggested", value: summary.suggestedMatches, color: "#F59E0B", textTone: "text-amber-700" },
    { label: "Unmatched", value: summary.unmatchedPlayers, color: "#EF4444", textTone: "text-red-700" },
    { label: "Duplicates", value: summary.duplicateRecords, color: "#E11D48", textTone: "text-rose-700" },
    { label: "Missing Data", value: summary.missingDataRecords, color: "#F97316", textTone: "text-orange-700" },
    { label: "Detected Teams", value: summary.detectedTeams, color: "#A855F7", textTone: "text-[#6D28D9]" },
  ];

  const pieTotal = chartMetrics.reduce((acc, m) => acc + m.value, 0);
  const radius = 86;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;
  let cumulativeFraction = 0;
  const pieSegments = chartMetrics.map((m) => {
    const fraction = pieTotal > 0 ? m.value / pieTotal : 0;
    const midFraction = cumulativeFraction + fraction / 2;
    const midAngle = midFraction * 2 * Math.PI - Math.PI / 2;
    const length = fraction * circumference;
    const dashOffset = -cumulativeOffset;
    cumulativeOffset += length;
    cumulativeFraction += fraction;
    return { ...m, fraction, midAngle, length, dashOffset };
  });

  const filteredMappings = workspace.mappings.filter((m) => {
    const ext = extById.get(m.extractedResultId);
    const needsAttention =
      m.status === "pending_review" ||
      m.status === "duplicate" ||
      m.status === "conflict" ||
      (m.status !== "rejected" && ext?.eliminations === null);
    if (filter === "attention") return needsAttention;
    if (filter === "confirmed")
      return m.status === "auto_confirmed" || m.status === "confirmed";
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Single Animated Pie/Donut Chart with Radial Slice Callouts */}
      <div className="rounded-[28px] border border-purple-200/75 bg-white/85 p-4 sm:p-6 backdrop-blur-2xl shadow-[0_18px_45px_-14px_rgba(124,58,237,0.14)] flex items-center justify-center">
        <div className="relative w-full max-w-[560px]">
          <svg className="w-full h-auto overflow-visible" viewBox="0 0 480 310">
            <defs>
              <mask id="pie-sweep-mask">
                <circle
                  cx="240"
                  cy="155"
                  r={radius}
                  fill="none"
                  stroke="white"
                  strokeWidth="34"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference}
                  transform="rotate(-90 240 155)"
                  className="animate-pie-sweep"
                />
              </mask>
            </defs>

            {/* Track */}
            <circle
              cx="240"
              cy="155"
              r={radius}
              fill="none"
              stroke="#F3E8FF"
              strokeWidth="24"
            />

            {/* Proportional Colored Arcs */}
            <g mask="url(#pie-sweep-mask)" transform="rotate(-90 240 155)">
              {pieSegments.map((seg) =>
                seg.length > 0 ? (
                  <circle
                    key={seg.label}
                    cx="240"
                    cy="155"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={activeSlice === seg.label ? "28" : "24"}
                    strokeDasharray={`${seg.length} ${circumference}`}
                    strokeDashoffset={seg.dashOffset}
                    onMouseEnter={() => setActiveSlice(seg.label)}
                    onMouseLeave={() => setActiveSlice(null)}
                    className="cursor-pointer transition-all duration-200"
                  />
                ) : null
              )}
            </g>

            {/* Radial Leader Lines & Smart Labels Placed Right Opposite Each Color */}
            {pieSegments
              .filter((seg) => seg.value > 0)
              .map((seg) => {
                const cos = Math.cos(seg.midAngle);
                const sin = Math.sin(seg.midAngle);
                const x1 = 240 + cos * 100;
                const y1 = 155 + sin * 100;
                const x2 = 240 + cos * 122;
                const y2 = 155 + sin * 122;
                const isRight = cos >= 0;
                const x3 = x2 + (isRight ? 16 : -16);

                return (
                  <g
                    key={`callout-${seg.label}`}
                    onMouseEnter={() => setActiveSlice(seg.label)}
                    onMouseLeave={() => setActiveSlice(null)}
                    className="cursor-pointer"
                  >
                    <polyline
                      points={`${x1},${y1} ${x2},${y2} ${x3},${y2}`}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="1.75"
                      strokeOpacity="0.7"
                    />
                    <circle cx={x1} cy={y1} r="3" fill={seg.color} />
                    <text
                      x={x3 + (isRight ? 6 : -6)}
                      y={y2 - 2}
                      textAnchor={isRight ? "start" : "end"}
                      className="fill-slate-800 text-[11px] font-semibold"
                    >
                      {seg.label}
                    </text>
                    <text
                      x={x3 + (isRight ? 6 : -6)}
                      y={y2 + 12}
                      textAnchor={isRight ? "start" : "end"}
                      fill={seg.color}
                      className="text-[13px] font-bold font-mono"
                    >
                      {seg.value}
                    </text>
                  </g>
                );
              })}

            {/* Center: Only clean Status */}
            <text
              x="240"
              y="161"
              textAnchor="middle"
              className={`text-xl font-bold ${
                statusLabel === "Ready" || statusLabel === "Published"
                  ? "fill-emerald-700"
                  : "fill-amber-700"
              }`}
            >
              {statusLabel}
            </text>
          </svg>
        </div>
      </div>

      {/* Controls */}
      <div className="control-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-purple-200/75 px-5 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              Step 4 · AI Reconciliation Control Room
            </h2>
            <div className="inline-flex rounded-lg bg-white p-1 border border-purple-200/75">
              {(
                [
                  ["attention", "Needs Resolution"],
                  ["confirmed", "Verified"],
                  ["all", "All Rows"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    filter === key
                      ? "bg-accent text-white"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isPublished && (
              <button
                type="button"
                onClick={() => void runReconciliation()}
                disabled={running}
                className="btn-secondary text-xs py-1.5 px-3"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${running ? "animate-spin" : ""}`}
                />
                Re-run Reconciliation
              </button>
            )}
          </div>
        </div>

        <div className="divide-y divide-black/15">
          {filteredMappings.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <UserCheck className="mx-auto h-8 w-8 text-emerald-400 mb-2" />
              <div className="text-sm font-medium text-slate-900">
                {filter === "attention"
                  ? "No unresolved player identities or missing values remain."
                  : "No records match this filter."}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Proceed to Final Review & Publish to inspect team totals and approve the match.
              </p>
            </div>
          ) : (
            filteredMappings.map((m) => {
              const ext = extById.get(m.extractedResultId);
              const linkedAtt = m.attendanceRecordId
                ? attById.get(m.attendanceRecordId)
                : undefined;
              const linkedSlot = m.slotAllocationId
                ? slotById.get(m.slotAllocationId)
                : undefined;

              const statusTone =
                m.status === "auto_confirmed" || m.status === "confirmed"
                  ? "ok"
                  : m.status === "rejected"
                  ? "muted"
                  : m.status === "duplicate" || m.status === "conflict"
                  ? "bad"
                  : "warn";

              return (
                <div
                  key={m.id}
                  className="p-4 sm:p-5 hover:bg-purple-50/40 transition-colors"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    {/* Left: OCR name & stats */}
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 font-mono">
                          {ext?.ocrPlayerIgn ?? "UNREADABLE"}
                        </span>
                        <StatusBadge
                          tone={statusTone}
                          label={`${m.status.replaceAll("_", " ")} · ${m.method.replaceAll("_", " ")}`}
                        />
                        {m.similarityScore !== null && (
                          <span className="text-[11px] font-mono text-slate-500">
                            {Math.round(m.similarityScore * 100)}% sim
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span>
                          Elims:{" "}
                          {ext?.eliminations === null ? (
                            <span className="text-red-700 font-semibold">
                              NULL (missing)
                            </span>
                          ) : (
                            <span className="text-slate-900 font-mono font-semibold">
                              {ext?.eliminations}
                            </span>
                          )}
                        </span>
                        <span>
                          Placement:{" "}
                          <span className="text-slate-800 font-mono">
                            {ext?.squadPlacement ? `#${ext.squadPlacement}` : "—"}
                          </span>
                        </span>
                        {linkedAtt && (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <Link2 className="h-3 w-3" />
                            {linkedAtt.playerIgn} ({linkedSlot?.teamName ?? "No slot"})
                          </span>
                        )}
                      </div>
                      {m.resolutionNote && (
                        <p className="text-xs text-amber-800 flex items-center gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          {m.resolutionNote}
                        </p>
                      )}
                    </div>

                    {/* Right: Resolution controls */}
                    {!isPublished && (
                      <div className="flex flex-col gap-2.5 lg:items-end shrink-0">
                        {/* Missing elimination inline fix */}
                        {m.status !== "rejected" && ext?.eliminations === null && (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              placeholder="Enter kills (0+)"
                              value={elimDraft[ext.id] ?? ""}
                              onChange={(e) =>
                                setElimDraft((p) => ({
                                  ...p,
                                  [ext.id]: e.target.value,
                                }))
                              }
                              className="control-input py-1 w-36 text-xs font-mono"
                            />
                            <button
                              type="button"
                              onClick={() => void saveEliminationValue(ext.id)}
                              className="btn-ok"
                            >
                              Save Kills
                            </button>
                          </div>
                        )}

                        {/* Candidate quick confirm */}
                        {m.candidates.length > 0 &&
                          m.status !== "confirmed" &&
                          m.status !== "rejected" && (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void resolveMapping({
                                    extractedResultId: m.extractedResultId,
                                    action: "confirm",
                                    attendanceRecordId:
                                      m.candidates[0].attendanceRecordId,
                                    saveAsAlias: Boolean(
                                      aliasToggle[m.extractedResultId]
                                    ),
                                  })
                                }
                                className="btn-ok"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Confirm → {m.candidates[0].playerIgn}
                              </button>
                              <label className="inline-flex items-center gap-1 text-[11px] text-slate-500 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(
                                    aliasToggle[m.extractedResultId]
                                  )}
                                  onChange={(e) =>
                                    setAliasToggle((p) => ({
                                      ...p,
                                      [m.extractedResultId]: e.target.checked,
                                    }))
                                  }
                                  className="rounded border-slate-500 bg-white text-accent"
                                />
                                Save alias
                              </label>
                            </div>
                          )}

                        {/* Manual map dropdown + Reject */}
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={manualSelect[m.extractedResultId] ?? ""}
                            onChange={(e) =>
                              setManualSelect((p) => ({
                                ...p,
                                [m.extractedResultId]: e.target.value,
                              }))
                            }
                            className="control-input py-1 text-xs w-52"
                          >
                            <option value="">Map manually to player...</option>
                            {workspace.attendanceRecords.map((a) => {
                              const team = a.slotAllocationId
                                ? slotById.get(a.slotAllocationId)?.teamName
                                : "Unknown";
                              return (
                                <option key={a.id} value={a.id}>
                                  #{a.slotNumber ?? "?"} {a.playerIgn} — {team}
                                </option>
                              );
                            })}
                          </select>
                          <button
                            type="button"
                            disabled={!manualSelect[m.extractedResultId]}
                            onClick={() =>
                              void resolveMapping({
                                extractedResultId: m.extractedResultId,
                                action: "manual_map",
                                attendanceRecordId:
                                  manualSelect[m.extractedResultId],
                                saveAsAlias: Boolean(
                                  aliasToggle[m.extractedResultId]
                                ),
                              })
                            }
                            className="btn-secondary text-xs py-1 px-2.5"
                          >
                            Map
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void resolveMapping({
                                extractedResultId: m.extractedResultId,
                                action: "reject",
                              })
                            }
                            className="btn-danger"
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-end border-t border-purple-200/75 px-5 py-3.5 bg-purple-50/40">
          <button type="button" onClick={onNext} className="btn-primary">
            Continue to Final Review & Publish
          </button>
        </div>
      </div>
    </div>
  );
}
