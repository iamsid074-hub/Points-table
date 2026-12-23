import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  listTournamentsAndMatches,
  updateTournamentSettings,
} from "@/lib/db/store";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  tournamentId: z.string().min(1),
  name: z.string().min(2).max(120).optional(),
  region: z.string().min(1).max(40).optional(),
  seasonLabel: z.string().min(1).max(80).optional(),
  minRosterSize: z.number().int().min(1).max(12).optional(),
  maxRosterSize: z.number().int().min(1).max(12).optional(),
  pointsPerKill: z.number().min(0).max(20).optional(),
  firstPlacePoints: z.number().min(0).max(100).optional(),
});

export async function GET() {
  const data = listTournamentsAndMatches();
  return NextResponse.json(data);
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid tournament settings", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const updated = updateTournamentSettings(parsed.data);
    if (!updated) {
      return NextResponse.json(
        { error: "Tournament not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ tournament: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}
