import { AppShell } from "@/components/AppShell";
import { HomeClient } from "@/components/HomeClient";
import { listTournamentsAndMatches } from "@/lib/db/store";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const { tournaments, matches } = listTournamentsAndMatches();
  const tournament = tournaments[0];
  const tMatches = matches.filter((m) => m.tournamentId === tournament?.id);
  const publishedMatches = tMatches.filter(
    (m) => m.status === "published"
  ).length;

  return (
    <AppShell>
      <HomeClient
        tournament={tournament}
        totalMatches={tMatches.length}
        publishedMatches={publishedMatches}
      />
    </AppShell>
  );
}
