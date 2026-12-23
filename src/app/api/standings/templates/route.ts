import { NextResponse } from "next/server";
import { listStandingsTemplates } from "@/lib/templates/standings-templates";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ templates: listStandingsTemplates() });
}
