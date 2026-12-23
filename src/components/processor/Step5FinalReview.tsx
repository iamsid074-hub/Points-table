"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Save,
  Trophy,
  Sparkles,
} from "lucide-react";
import type { MatchWorkspacePayload } from "@/lib/types";

export function Step5FinalReview({
  workspace,
  onWorkspaceUpdate,
  onSaveDraft,
  notify,
}: {
  workspace: MatchWorkspacePayload;
  onWorkspaceUpdate: (ws: MatchWorkspacePayload) => void;
  onSaveDraft: () => void;
  notify: (msg: string, tone?: "ok" | "warn" | "bad") => void;
}) {
  const [approverName, setApproverName] = useState("Arjun Mehta (Lead Referee)");
  const [approvalNote, setApprovalNote] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  const isPublished = workspace.match.status === "published";
  const hasBlocking = workspace.blockingIssues.length > 0;

  const updatePlacement = async (slotAllocationId: string, raw: string) => {
    const trimmed = raw.trim();
    const placement = trimmed === "" ? null : Number.parseInt(trimmed, 10);
    if (trimmed !== "" && (!Number.isFinite(placement) || (placement ?? 0) < 1)) {
      return;
    }

    try {
      const res = await fetch(
        `/api/matches/${workspace.match.id}/placements`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slotAllocationId, placement }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Placement update failed");
      onWorkspaceUpdate(data.workspace);
      notify("Updated team placement and recalculated points.", "ok");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Error", "bad");
    }
  };

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      const res = await fetch(`/api/matches/${workspace.match.id}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Recalculation failed");
      onWorkspaceUpdate(data);
      notify("Scores recalculated deterministically on the backend.", "ok");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Error", "bad");
    } finally {
      setRecalculating(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const res = await fetch(`/api/matches/${workspace.match.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          approvedByName: approverName.trim() || "Tournament Organizer",
          approvalNote: approvalNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Publication blocked");
      onWorkspaceUpdate(data.workspace);
      notify(
        `Match approved & published as immutable Revision #${data.approval.revisionNumber}. Overall tournament standings updated!`,
        "ok"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Publish failed", "bad");
    } finally {
      setPublishing(false);
    }
  };

  if (isPublished) {
    return (
      <div className="rounded-[28px] border border-purple-200/75 bg-white/85 p-8 backdrop-blur-2xl shadow-[0_20px_50px_-14px_rgba(124,58,237,0.16)] flex flex-col items-center justify-center gap-4 text-center max-w-md mx-auto">
        <Link
          href="/standings?view=table"
          className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-white/90 px-7 py-4 text-base font-semibold tracking-tight text-[#6D28D9] shadow-[0_12px_30px_-8px_rgba(124,58,237,0.25)] ring-1 ring-black transition-all duration-200 hover:-translate-y-0.5 hover:bg-purple-50/70 active:scale-[0.96]"
        >
          <Trophy className="h-4 w-4 text-[#7C3AED]" />
          Overall Standings
        </Link>

        <Link
          href="/standings?view=poster"
          className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] px-7 py-4 text-base font-semibold tracking-tight text-white shadow-[0_14px_34px_-6px_rgba(124,58,237,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)] ring-1 ring-purple-500/30 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-6px_rgba(124,58,237,0.68)] active:scale-[0.96]"
        >
          <Sparkles className="h-4 w-4" />
          Points Table (Graphically)
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Blocking Issues / Warnings Panel */}
      {!isPublished && hasBlocking && (
        <div className="rounded-card border border-bad/35 bg-bad/10 p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-700">
            <AlertTriangle className="h-4 w-4" />
            Publication Blocked — {workspace.blockingIssues.length} Unresolved Validation Issue(s)
          </div>
          <ul className="space-y-1 text-xs text-red-700 list-disc pl-5 max-h-44 overflow-y-auto">
            {workspace.blockingIssues.map((issue, idx) => (
              <li key={idx}>{issue.message}</li>
            ))}
          </ul>
        </div>
      )}

      {!isPublished && !hasBlocking && (
        <div className="rounded-card border border-ok/30 bg-ok/10 p-4 flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
          <div className="text-xs text-emerald-800">
            <span className="font-semibold">All validation checks passed.</span>{" "}
            {workspace.warnings.length > 0
              ? `(${workspace.warnings.length} non-blocking warning(s) logged in audit history.)`
              : "Zero blocking issues or warnings."}
          </div>
        </div>
      )}

      {/* Comprehensive Match Points Table */}
      <div className="control-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-purple-200/75 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Step 5 · Final Verified Match Results
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Scoring Rule: {workspace.tournament.scoringRule.name} ({workspace.tournament.scoringRule.pointsPerKill} pt/finish, #1 = {workspace.tournament.scoringRule.placementPoints["1"] ?? 10} pts)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRecalculate()}
              disabled={recalculating}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${recalculating ? "animate-spin" : ""}`}
              />
              Recalculate Scores
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-purple-50/70 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 w-14">Rank</th>
                <th className="px-4 py-3 w-16">Slot</th>
                <th className="px-4 py-3">Official Team Name</th>
                <th className="px-4 py-3">Player Eliminations (Roster)</th>
                <th className="px-4 py-3 w-24 text-center">Place #</th>
                <th className="px-4 py-3 w-24 text-right">Place Pts</th>
                <th className="px-4 py-3 w-24 text-right">Finishes</th>
                <th className="px-4 py-3 w-24 text-right">Finish Pts</th>
                <th className="px-4 py-3 w-24 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/15">
              {workspace.teamResults.map((tr) => (
                <tr
                  key={tr.slotAllocationId}
                  className="hover:bg-purple-50/50 align-top"
                >
                  <td className="px-4 py-3 font-mono font-semibold text-slate-800">
                    #{tr.rankPosition ?? "—"}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    #{tr.slotNumber ?? "?"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {tr.teamName}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {tr.groupLabel ? `Group ${tr.groupLabel} · ` : ""}
                      {tr.rosterCount} registered
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {tr.players.length === 0 ? (
                      <span className="text-xs text-slate-500 italic">
                        No linked stats
                      </span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {tr.players.map((p) => (
                          <span
                            key={p.id}
                            className="inline-flex items-center gap-1 rounded-md bg-white border border-purple-200/75 px-2 py-0.5 text-[11px]"
                          >
                            <span className="text-slate-800">{p.playerIgn}</span>
                            <span
                              className={`font-mono font-semibold ${
                                p.eliminations === null
                                  ? "text-red-700"
                                  : p.eliminations === 0
                                  ? "text-slate-500"
                                  : "text-emerald-700"
                              }`}
                            >
                              {p.eliminations === null ? "NULL" : p.eliminations}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {isPublished ? (
                      <span className="font-mono font-semibold text-slate-900">
                        {tr.placement !== null ? `#${tr.placement}` : "—"}
                      </span>
                    ) : (
                      <input
                        type="number"
                        min={1}
                        max={100}
                        defaultValue={tr.placement ?? ""}
                        onBlur={(e) =>
                          void updatePlacement(
                            tr.slotAllocationId,
                            e.target.value
                          )
                        }
                        className="control-input py-1 px-2 text-center font-mono w-16 mx-auto"
                      />
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-800">
                    {tr.placementPoints}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-800">
                    {tr.totalEliminations}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-800">
                    {tr.finishPoints}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-accent">
                    {tr.totalPoints}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Approval box (only when not yet published) */}
      {!isPublished && (
        <div className="control-panel p-5 max-w-lg space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-accent" />
            Approve & Publish Results
          </h3>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Approving Organizer / Referee
            </label>
            <input
              type="text"
              value={approverName}
              onChange={(e) => setApproverName(e.target.value)}
              className="control-input"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Approval Note (Optional)
            </label>
            <textarea
              rows={2}
              value={approvalNote}
              onChange={(e) => setApprovalNote(e.target.value)}
              className="control-input resize-none"
              placeholder="Verified against lobby screenshots..."
            />
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={onSaveDraft}
              className="btn-secondary flex-1"
            >
              <Save className="h-4 w-4" />
              Save Draft
            </button>
            <button
              type="button"
              disabled={hasBlocking || publishing}
              onClick={() => void handlePublish()}
              className="btn-primary flex-1"
            >
              <ShieldCheck className="h-4 w-4" />
              {publishing ? "Publishing..." : "Approve & Publish"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
