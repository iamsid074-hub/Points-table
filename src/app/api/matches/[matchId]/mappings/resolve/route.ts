import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getMatchWorkspace,
  resolvePlayerMapping,
  runAndPersistReconciliation,
} from "@/lib/db/store";

const resolveSchema = z.object({
  extractedResultId: z.string().min(1),
  action: z.enum(["confirm", "reject", "manual_map"]),
  attendanceRecordId: z.string().nullable().optional(),
  note: z.string().max(400).optional(),
  saveAsAlias: z.boolean().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await context.params;
  try {
    const body = await req.json();
    const parsed = resolveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid mapping resolution payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const mapping = resolvePlayerMapping({
      matchId,
      ...parsed.data,
    });
    if (!mapping) {
      return NextResponse.json(
        { error: "Could not resolve mapping. Ensure the target attendance record exists." },
        { status: 400 }
      );
    }

    runAndPersistReconciliation(matchId);
    return NextResponse.json({ workspace: getMatchWorkspace(matchId) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Resolution failed" },
      { status: 500 }
    );
  }
}
