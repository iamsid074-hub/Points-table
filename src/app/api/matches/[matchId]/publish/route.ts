import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { approveAndPublishMatch, getMatchWorkspace } from "@/lib/db/store";

const schema = z.object({
  approvedByName: z.string().min(2).max(120).default("Tournament Organizer"),
  approvalNote: z.string().max(500).optional(),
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
        { error: "Invalid publish payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = approveAndPublishMatch({
      matchId,
      ...parsed.data,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error,
          blockingIssues: result.blockingIssues ?? [],
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      approval: result.approval,
      teamResults: result.teamResults,
      workspace: getMatchWorkspace(matchId),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Publish failed" },
      { status: 500 }
    );
  }
}
