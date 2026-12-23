import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { MatchProcessorClient } from "@/components/processor/MatchProcessorClient";
import { getMatchWorkspace } from "@/lib/db/store";

export const dynamic = "force-dynamic";

export default async function ProcessorPage({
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
      <MatchProcessorClient initialWorkspace={workspace} />
    </AppShell>
  );
}
