import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { MatchProcessorClient } from "@/components/processor/MatchProcessorClient";
import { ensureMatchExists, getMatchWorkspace } from "@/lib/db/store";

export const dynamic = "force-dynamic";

export default async function ProcessorPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  let workspace = getMatchWorkspace(matchId);

  if (!workspace && matchId.startsWith("match-")) {
    let meta: {
      id: string;
      tournamentId?: string;
      matchNumber?: number;
      title?: string;
      mapName?: string;
    } = { id: matchId };

    try {
      const cookieStore = await cookies();
      const raw = cookieStore.get("pt_last_match")?.value;
      if (raw) {
        const parsed = JSON.parse(raw) as typeof meta;
        if (parsed.id === matchId) {
          meta = parsed;
        }
      }
    } catch {
      // Ignore malformed cookie
    }

    ensureMatchExists(meta);
    workspace = getMatchWorkspace(matchId);
  }

  if (!workspace) {
    notFound();
  }

  return (
    <AppShell>
      <MatchProcessorClient initialWorkspace={workspace} />
    </AppShell>
  );
}
