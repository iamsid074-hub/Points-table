import Link from "next/link";
import { Trophy, MapPin, ChevronLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { listTournamentsAndMatches } from "@/lib/db/store";

export const dynamic = "force-dynamic";

export default function HistoryPage() {
  const { tournaments, matches, standingsByTournament } =
    listTournamentsAndMatches();
  const tournament = tournaments[0];
  const tMatches = matches
    .filter((m) => m.tournamentId === tournament?.id)
    .sort((a, b) => b.matchNumber - a.matchNumber);
  const standings = tournament ? standingsByTournament[tournament.id] ?? [] : [];
  const publishedCount = tMatches.filter((m) => m.status === "published").length;

  return (
    <AppShell>
      <Link
        href="/"
        className="fixed top-3 left-3 z-40 inline-flex items-center gap-0.5 text-[13px] font-medium text-[#007AFF] transition-all duration-150 hover:opacity-75 active:scale-95"
      >
        <ChevronLeft className="h-4 w-4 stroke-[2.25]" />
        <span>Home</span>
      </Link>
      <div className="!-mt-3 space-y-6">
        <div className="flex items-center justify-end px-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            PT History
          </h1>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="control-card p-5">
            <div className="text-xs text-slate-500">Total Matches</div>
            <div className="mt-1.5 text-2xl font-semibold text-slate-900">
              {tMatches.length}
            </div>
          </div>
          <div className="control-card p-5">
            <div className="text-xs text-slate-500">Published Matches</div>
            <div className="mt-1.5 text-2xl font-semibold text-emerald-600">
              {publishedCount}
            </div>
          </div>
          <div className="control-card p-5">
            <div className="text-xs text-slate-500">Teams Ranked</div>
            <div className="mt-1.5 text-2xl font-semibold text-slate-900">
              {standings.length}
            </div>
          </div>
          <div className="control-card p-5">
            <div className="text-xs text-slate-500">Current Leader</div>
            <div className="mt-1.5 text-lg font-semibold text-accent truncate">
              {standings[0]?.teamName ?? "—"}
            </div>
            {standings[0] && (
              <div className="text-xs text-slate-500 mt-0.5 font-mono">
                {standings[0].totalPoints} pts · {standings[0].totalKills} kills
              </div>
            )}
          </div>
        </div>

        {/* Clean Fluid-Glass Match Cards: Title + Map + Leaderboard button */}
        {tMatches.length === 0 ? (
          <div className="rounded-[28px] border border-purple-200/75 bg-white/85 p-10 text-center text-sm text-slate-500">
            No matches yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tMatches.map((m) => (
              <div
                key={m.id}
                className="rounded-[24px] border border-purple-200/75 bg-white/85 p-5 backdrop-blur-2xl shadow-[0_14px_36px_-14px_rgba(124,58,237,0.16)] flex items-center justify-between gap-4 hover:-translate-y-0.5 transition-all duration-200"
              >
                <div className="min-w-0 space-y-1">
                  <h2 className="text-base font-bold text-slate-900 truncate">
                    {m.title}
                  </h2>
                  <div className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-[#7C3AED]" />
                    <span>{m.mapName}</span>
                  </div>
                </div>

                <Link
                  href={
                    m.status === "published"
                      ? `/matches/${m.id}`
                      : `/processor/${m.id}`
                  }
                  className="btn-primary text-xs py-2 px-4 shrink-0"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  Leaderboard
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
