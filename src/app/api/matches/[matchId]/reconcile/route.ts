import { NextRequest, NextResponse } from "next/server";
import { getMatchWorkspace, runAndPersistReconciliation } from "@/lib/db/store";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await context.params;
  const ok = runAndPersistReconciliation(matchId);
  if (!ok) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }
  return NextResponse.json({ workspace: getMatchWorkspace(matchId) });
}
