import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getMatchWorkspace, updateMatchMeta } from "@/lib/db/store";

export const dynamic = "force-dynamic";

const patchMatchSchema = z.object({
  currentStep: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
  ]).optional(),
  status: z.enum(["draft", "processing", "review"]).optional(),
  title: z.string().min(2).max(120).optional(),
  mapName: z.string().min(2).max(60).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await context.params;
  const workspace = getMatchWorkspace(matchId);
  if (!workspace) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }
  return NextResponse.json(workspace);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await context.params;
  try {
    const body = await req.json();
    const parsed = patchMatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = updateMatchMeta(matchId, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }
    return NextResponse.json({ match: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}
