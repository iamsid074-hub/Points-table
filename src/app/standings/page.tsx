import { AppShell } from "@/components/AppShell";
import { IosBackLink } from "@/components/IosBackLink";
import { listTournamentsAndMatches } from "@/lib/db/store";
import { listStandingsTemplates } from "@/lib/templates/standings-templates";
import { StandingsStudioClient } from "@/components/standings/StandingsStudioClient";
import { StandingsInfoButton } from "@/components/standings/StandingsInfoButton";

export const dynamic = "force-dynamic";

export default async function StandingsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const sp = await searchParams;
  const initialView = sp.view === "table" ? "table" : "poster";
  const { tournaments, matches, standingsByTournament } =
    listTournamentsAndMatches();
  const tournament = tournaments[0];
  const standings = tournament ? standingsByTournament[tournament.id] ?? [] : [];
  const publishedMatches = matches
    .filter((m) => m.tournamentId === tournament?.id && m.status === "published")
    .sort((a, b) => a.matchNumber - b.matchNumber);
  const matchRangeLabel =
    publishedMatches.length > 0
      ? `MATCH ${String(publishedMatches[0].matchNumber).padStart(2, "0")} – ${String(
          publishedMatches[publishedMatches.length - 1].matchNumber
        ).padStart(2, "0")}`
      : "";
  const templates = listStandingsTemplates();

  return (
    <AppShell>
      <IosBackLink defaultHref="/history" defaultLabel="PT History" />
      <div className="!-mt-3 space-y-6">
        <div className="flex items-center justify-end gap-2.5 px-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 text-right">
            Overall Standings
          </h1>
          <StandingsInfoButton />
        </div>

        <StandingsStudioClient
          tournamentName={tournament?.name ?? "Tournament"}
          publishedMatchesCount={publishedMatches.length}
          matchRangeLabel={matchRangeLabel}
          standings={standings}
          initialTemplates={templates}
          initialView={initialView}
        />
      </div>
    </AppShell>
  );
}
