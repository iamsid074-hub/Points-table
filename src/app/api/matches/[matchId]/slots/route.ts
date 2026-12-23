import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getMatchWorkspace, saveSlotAllocations } from "@/lib/db/store";

const slotSchema = z.object({
  id: z.string().optional(),
  slotNumber: z.number().int().nullable(),
  teamName: z.string(),
  teamLogoUrl: z.string().nullable().optional(),
  groupLabel: z.string().nullable().optional(),
});

const payloadSchema = z.object({
  rows: z.array(slotSchema),
  createNewVersion: z.boolean().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await context.params;
  try {
    const body = await req.json();
    const parsed = payloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid slot allocations payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const saved = saveSlotAllocations({
      matchId,
      rows: parsed.data.rows,
      createNewVersion: parsed.data.createNewVersion,
    });
    if (!saved) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    return NextResponse.json({ workspace: getMatchWorkspace(matchId) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save slots" },
      { status: 500 }
    );
  }
}
