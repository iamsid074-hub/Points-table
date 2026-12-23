import { NextRequest, NextResponse } from "next/server";
import {
  addExtractedResults,
  getMatchWorkspace,
  recordMatchUpload,
  runAndPersistReconciliation,
  saveAttendanceRecords,
  savePrivateUploadFile,
  saveSlotAllocations,
} from "@/lib/db/store";
import {
  parseAttendanceFile,
  parseSlotAllocationFile,
} from "@/lib/extraction/spreadsheet-parser";
import {
  extractAttendanceImage,
  extractMatchScreenshot,
  extractSlotAllocationImage,
} from "@/lib/extraction/ocr-adapter";
import type { UploadKind } from "@/lib/types";

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_EXTENSIONS: Record<UploadKind, string[]> = {
  slot_allocation: [".xlsx", ".xls", ".csv", ".pdf", ".jpg", ".jpeg", ".png"],
  attendance: [".xlsx", ".xls", ".csv", ".pdf", ".jpg", ".jpeg", ".png"],
  match_result_screenshot: [".jpg", ".jpeg", ".png", ".webp"],
};

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await context.params;
  const workspace = getMatchWorkspace(matchId);
  if (!workspace) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }

  try {
    const formData = await req.formData();
    const kind = String(formData.get("kind") ?? "") as UploadKind;
    if (!ALLOWED_EXTENSIONS[kind]) {
      return NextResponse.json(
        { error: "Invalid upload kind. Must be slot_allocation, attendance, or match_result_screenshot." },
        { status: 400 }
      );
    }

    const files = formData.getAll("files").filter((f): f is File => f instanceof File);
    const singleFile = formData.get("file");
    if (files.length === 0 && singleFile instanceof File) {
      files.push(singleFile);
    }

    if (files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    const results: Array<{
      filename: string;
      duplicate: boolean;
      extractionStatus: string;
      provider: string;
      notes: string;
      rowsCount: number;
      uploadId: string;
    }> = [];

    for (const file of files) {
      if (file.size === 0 || file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: `File "${file.name}" exceeds the 15 MB limit or is empty.` },
          { status: 400 }
        );
      }

      const lower = file.name.toLowerCase();
      const validExt = ALLOWED_EXTENSIONS[kind].some((ext) => lower.endsWith(ext));
      if (!validExt) {
        return NextResponse.json(
          {
            error: `Unsupported file type for "${file.name}". Allowed: ${ALLOWED_EXTENSIONS[kind].join(", ")}.`,
          },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const saved = savePrivateUploadFile({
        tournamentId: workspace.tournament.id,
        matchId: workspace.match.id,
        kind,
        originalFilename: file.name,
        buffer,
      });

      if (kind === "slot_allocation") {
        const isImage =
          lower.endsWith(".jpg") ||
          lower.endsWith(".jpeg") ||
          lower.endsWith(".png");
        const parsed = isImage
          ? await extractSlotAllocationImage({
              buffer,
              mimeType: file.type || "image/png",
              filename: file.name,
            })
          : parseSlotAllocationFile(buffer, file.name, file.type);
        const rec = recordMatchUpload({
          tournamentId: workspace.tournament.id,
          matchId: workspace.match.id,
          kind,
          originalFilename: file.name,
          mimeType: file.type || "application/octet-stream",
          fileSizeBytes: file.size,
          sha256Hash: saved.sha256Hash,
          storagePath: saved.storagePath,
          extractionStatus: parsed.status,
          extractionProvider: parsed.provider,
          extractionNotes: parsed.notes,
          rawExtraction: parsed.rawPreview,
          uploadedBy: "Tournament Organizer",
        });

        if (!rec.duplicate && parsed.rows.length > 0) {
          saveSlotAllocations({
            matchId: workspace.match.id,
            rows: parsed.rows,
            uploadId: rec.upload.id,
          });
        }

        results.push({
          filename: file.name,
          duplicate: rec.duplicate,
          extractionStatus: parsed.status,
          provider: parsed.provider,
          notes: rec.duplicate
            ? "Duplicate file (matching SHA-256) already processed for this match."
            : parsed.notes,
          rowsCount: parsed.rows.length,
          uploadId: rec.upload.id,
        });
      } else if (kind === "attendance") {
        const isImage =
          lower.endsWith(".jpg") ||
          lower.endsWith(".jpeg") ||
          lower.endsWith(".png");
        const parsed = isImage
          ? await extractAttendanceImage({
              buffer,
              mimeType: file.type || "image/png",
              filename: file.name,
            })
          : parseAttendanceFile(buffer, file.name, file.type);
        const rec = recordMatchUpload({
          tournamentId: workspace.tournament.id,
          matchId: workspace.match.id,
          kind,
          originalFilename: file.name,
          mimeType: file.type || "application/octet-stream",
          fileSizeBytes: file.size,
          sha256Hash: saved.sha256Hash,
          storagePath: saved.storagePath,
          extractionStatus: parsed.status,
          extractionProvider: parsed.provider,
          extractionNotes: parsed.notes,
          rawExtraction: parsed.rawPreview,
          uploadedBy: "Tournament Organizer",
        });

        if (!rec.duplicate && parsed.rows.length > 0) {
          saveAttendanceRecords({
            matchId: workspace.match.id,
            rows: parsed.rows,
            uploadId: rec.upload.id,
          });
        }

        results.push({
          filename: file.name,
          duplicate: rec.duplicate,
          extractionStatus: parsed.status,
          provider: parsed.provider,
          notes: rec.duplicate
            ? "Duplicate file (matching SHA-256) already processed for this match."
            : parsed.notes,
          rowsCount: parsed.rows.length,
          uploadId: rec.upload.id,
        });
      } else {
        const ocr = await extractMatchScreenshot({
          buffer,
          mimeType: file.type || "image/png",
          filename: file.name,
        });

        const rec = recordMatchUpload({
          tournamentId: workspace.tournament.id,
          matchId: workspace.match.id,
          kind,
          originalFilename: file.name,
          mimeType: file.type || "image/png",
          fileSizeBytes: file.size,
          sha256Hash: saved.sha256Hash,
          storagePath: saved.storagePath,
          extractionStatus: ocr.status,
          extractionProvider: ocr.provider,
          extractionNotes: ocr.notes,
          rawExtraction: ocr.rawResponse,
          uploadedBy: "Tournament Organizer",
        });

        if (!rec.duplicate && ocr.rows.length > 0) {
          addExtractedResults({
            matchId: workspace.match.id,
            uploadId: rec.upload.id,
            rows: ocr.rows,
            actionSummary: `Extracted ${ocr.rows.length} player row(s) from ${file.name} via ${ocr.provider}.`,
          });
          runAndPersistReconciliation(workspace.match.id);
        }

        results.push({
          filename: file.name,
          duplicate: rec.duplicate,
          extractionStatus: ocr.status,
          provider: ocr.provider,
          notes: rec.duplicate
            ? "Duplicate screenshot (matching SHA-256) already uploaded for this match."
            : ocr.notes,
          rowsCount: ocr.rows.length,
          uploadId: rec.upload.id,
        });
      }
    }

    const updatedWorkspace = getMatchWorkspace(matchId);
    return NextResponse.json({ results, workspace: updatedWorkspace });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload processing failed" },
      { status: 500 }
    );
  }
}
