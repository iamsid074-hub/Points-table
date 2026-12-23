import { NextRequest, NextResponse } from "next/server";
import {
  deleteMatchUpload,
  getMatchWorkspace,
  readDb,
  readPrivateUploadFile,
} from "@/lib/db/store";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ uploadId: string }> }
) {
  const { uploadId } = await context.params;
  const db = readDb();
  const upload = db.uploads.find((u) => u.id === uploadId);
  if (!upload) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const buffer = readPrivateUploadFile(upload.storagePath);
  if (!buffer) {
    return NextResponse.json(
      { error: "Stored file missing from private storage" },
      { status: 404 }
    );
  }

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": upload.mimeType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${encodeURIComponent(
        upload.originalFilename
      )}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ uploadId: string }> }
) {
  const { uploadId } = await context.params;
  const res = deleteMatchUpload(uploadId);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 400 });
  }
  return NextResponse.json({
    ok: true,
    workspace: res.matchId ? getMatchWorkspace(res.matchId) : null,
  });
}
