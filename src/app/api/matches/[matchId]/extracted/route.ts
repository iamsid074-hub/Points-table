import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  addExtractedResults,
  getMatchWorkspace,
  runAndPersistReconciliation,
  updateExtractedResultRow,
} from "@/lib/db/store";

const rowSchema = z.object({
  ocrPlayerIgn: z.string().nullable(),
  eliminations: z.number().int().min(0).nullable(),
  squadPlacement: z.number().int().min(1).max(100).nullable(),
  damage: z.number().int().min(0).nullable().optional(),
  assists: z.number().int().min(0).nullable().optional(),
  isUnreadable: z.boolean().optional(),
  rawText: z.string().nullable().optional(),
});

const postSchema = z.object({
  mode: z.enum(["manual", "demo_fixture"]).default("manual"),
  rows: z.array(rowSchema).optional(),
  replaceExisting: z.boolean().optional(),
});

const patchSchema = z.object({
  extractedResultId: z.string().min(1),
  ocrPlayerIgn: z.string().nullable().optional(),
  eliminations: z.number().int().min(0).nullable().optional(),
  squadPlacement: z.number().int().min(1).max(100).nullable().optional(),
  damage: z.number().int().min(0).nullable().optional(),
  reason: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await context.params;
  try {
    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid extracted results payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.mode === "demo_fixture") {
      const ws = getMatchWorkspace(matchId);
      if (!ws) {
        return NextResponse.json({ error: "Match not found" }, { status: 404 });
      }
      // Build a realistic demo fixture from the current match's attendance records
      const demoRows = ws.attendanceRecords.slice(0, 12).map((a, idx) => ({
        ocrPlayerIgn: idx === 2 ? a.playerIgn.toLowerCase() : a.playerIgn,
        eliminations: idx === 4 ? 0 : (idx % 4) + 1,
        squadPlacement: a.slotNumber && a.slotNumber <= 8 ? a.slotNumber : 8,
        damage: 210 + idx * 45,
        confidence: 0.96,
        metadata: { source: "labeled_demo_fixture" },
      }));

      addExtractedResults({
        matchId,
        uploadId: null,
        rows: demoRows,
        replaceExisting: Boolean(parsed.data.replaceExisting),
        actionSummary: `Loaded labeled Demo Fixture (${demoRows.length} rows) derived from match attendance.`,
      });
    } else {
      const rows = parsed.data.rows ?? [];
      if (rows.length === 0) {
        return NextResponse.json(
          { error: "Provide at least one extracted result row." },
          { status: 400 }
        );
      }
      addExtractedResults({
        matchId,
        uploadId: null,
        rows: rows.map((r) => ({
          ...r,
          confidence: 1,
          metadata: { source: "manual_entry" },
        })),
        replaceExisting: Boolean(parsed.data.replaceExisting),
        actionSummary: `Added ${rows.length} manually entered match result row(s).`,
      });
    }

    runAndPersistReconciliation(matchId);
    return NextResponse.json({ workspace: getMatchWorkspace(matchId) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save results" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await context.params;
  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid stat override payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = updateExtractedResultRow({
      matchId,
      ...parsed.data,
    });
    if (!updated) {
      return NextResponse.json({ error: "Extracted result row not found" }, { status: 404 });
    }

    runAndPersistReconciliation(matchId);
    return NextResponse.json({ workspace: getMatchWorkspace(matchId) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update row" },
      { status: 500 }
    );
  }
}
