import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getMatchWorkspace, saveAttendanceRecords } from "@/lib/db/store";

const rowSchema = z.object({
  id: z.string().optional(),
  slotNumber: z.number().int().nullable(),
  playerIgn: z.string(),
  externalPlayerId: z.string().nullable().optional(),
  isSubstitute: z.boolean().optional(),
});

const payloadSchema = z.object({
  rows: z.array(rowSchema),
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
        { error: "Invalid attendance payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const saved = saveAttendanceRecords({
      matchId,
      rows: parsed.data.rows,
    });
    if (!saved) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    return NextResponse.json({ workspace: getMatchWorkspace(matchId) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save attendance" },
      { status: 500 }
    );
  }
}
