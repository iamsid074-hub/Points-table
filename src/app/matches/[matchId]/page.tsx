import Link from "next/link";
import { notFound } from "next/navigation";
import { Trophy, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { IosBackLink } from "@/components/IosBackLink";
import { MatchStatusBadge, StatusBadge } from "@/components/StatusBadge";
import { getMatchWorkspace } from "@/lib/db/store";

export const dynamic = "force-dynamic";

export default async function MatchDetailPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const workspace = getMatchWorkspace(matchId);
  if (!workspace) {
    notFound();
  }

  return (
    <AppShell>
      <IosBackLink defaultHref="/history" defaultLabel="PT History" />
      <div className="!-mt-3 space-y-6">
        <div className="flex flex-wrap items-center justify-end gap-3 px-1">
          <MatchStatusBadge status={workspace.match.status} />
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 text-right truncate">
            {workspace.match.title}
          </h1>
        </div>

        <div className="flex items-center justify-end gap-2">
          <Link
            href={`/processor/${workspace.match.id}`}
            className="btn-secondary text-xs"
          >
            Open Processor / Audit
          </Link>
          <Link href="/standings" className="btn-primary text-xs">
            <Trophy className="h-3.5 w-3.5" />
            Overall Standings
          </Link>
        </div>

        <div className="control-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-purple-200/75 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Verified Match Leaderboard
            </h2>
            {workspace.approvals[0] && (
              <StatusBadge
                tone="ok"
                icon="shield"
                label={`Rev #${workspace.approvals[0].revisionNumber} · ${workspace.approvals[0].checksumSha256.slice(0, 10)}`}
              />
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-purple-50/70 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 w-16">Rank</th>
                  <th className="px-4 py-3 w-16">Slot</th>
                  <th className="px-4 py-3">Team</th>
                  <th className="px-4 py-3">Player Finishes</th>
                  <th className="px-4 py-3 w-24 text-right">Place</th>
                  <th className="px-4 py-3 w-24 text-right">Place Pts</th>
                  <th className="px-4 py-3 w-24 text-right">Finishes</th>
                  <th className="px-4 py-3 w-24 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/15">
                {workspace.teamResults.map((tr) => (
                  <tr key={tr.id} className="hover:bg-purple-50/50">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                      #{tr.rankPosition}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      #{tr.slotNumber ?? "?"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        {tr.teamName}
                        {tr.isChickenDinner && (
                          <span className="rounded bg-ok/15 border border-ok/30 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                            WIN
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {tr.players.map((p) => (
                          <span
                            key={p.id}
                            className="rounded-md bg-white border border-purple-200/75 px-2 py-0.5 text-[11px] text-slate-800"
                          >
                            {p.playerIgn}:{" "}
                            <span className="font-mono font-semibold text-emerald-700">
                              {p.eliminations ?? "—"}
                            </span>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700">
                      {tr.placement ? `#${tr.placement}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700">
                      {tr.placementPoints}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700">
                      {tr.totalEliminations}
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

        {workspace.approvals[0] && (
          <div className="control-card p-4 flex items-center gap-3 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>
              SHA-256 verification digest:{" "}
              <code className="font-mono text-slate-800">
                {workspace.approvals[0].checksumSha256}
              </code>
            </span>
          </div>
        )}
      </div>
    </AppShell>
  );
}
