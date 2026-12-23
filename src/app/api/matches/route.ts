import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createMatch } from "@/lib/db/store";

const createMatchSchema = z.object({
  tournamentId: z.string().min(1),
  title: z.string().min(2).max(120),
  mapName: z.string().min(2).max(60).default("Erangel"),
  scheduledAt: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createMatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid match payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const match = createMatch(parsed.data);
    const res = NextResponse.json({ match }, { status: 201 });
    res.cookies.set(
      "pt_last_match",
      JSON.stringify({
        id: match.id,
        tournamentId: match.tournamentId,
        matchNumber: match.matchNumber,
        title: match.title,
        mapName: match.mapName,
      }),
      { path: "/", maxAge: 60 * 60 * 24, sameSite: "lax" }
    );
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create match" },
      { status: 500 }
    );
  }
}
