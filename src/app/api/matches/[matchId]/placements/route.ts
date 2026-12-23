import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getMatchWorkspace, setTeamPlacementOverride } from "@/lib/db/store";

const schema = z.object({
  slotAllocationId: z.string().min(1),
  placement: z.number().int().min(1).max(100).nullable(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await context.params;
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid placement payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    setTeamPlacementOverride({
      matchId,
      ...parsed.data,
    });

    return NextResponse.json({ workspace: getMatchWorkspace(matchId) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Placement update failed" },
      { status: 500 }
    );
  }
}
