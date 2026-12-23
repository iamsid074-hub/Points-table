import * as XLSX from "xlsx";
import { normalizeWhitespace } from "@/lib/engine/normalize";

export interface ParsedSlotRow {
  slotNumber: number | null;
  teamName: string;
  teamLogoUrl: string | null;
  groupLabel: string | null;
}

export interface ParsedAttendanceRow {
  slotNumber: number | null;
  playerIgn: string;
  externalPlayerId: string | null;
  isSubstitute: boolean;
}

export interface ParseResult<T> {
  rows: T[];
  status: "extracted" | "partial" | "manual_review_required";
  provider: string;
  notes: string;
  rawPreview: unknown;
}

function parseSlotNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw).replace(/[^0-9-]/g, "").trim();
  if (!cleaned) return null;
  const num = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(num)) return null;
  return num;
}

function parseBooleanSub(raw: unknown): boolean {
  if (typeof raw === "boolean") return raw;
  const s = String(raw ?? "").trim().toLowerCase();
  return ["true", "yes", "y", "1", "sub", "substitute", "reserve"].includes(s);
}

function findColumnKey(keys: string[], candidates: string[]): string | undefined {
  const normalized = keys.map((k) => ({
    raw: k,
    norm: k.toLowerCase().replace(/[^a-z0-9]/g, ""),
  }));
  for (const cand of candidates) {
    const found = normalized.find((k) => k.norm === cand);
    if (found) return found.raw;
  }
  for (const cand of candidates) {
    const found = normalized.find((k) => k.norm.includes(cand));
    if (found) return found.raw;
  }
  return undefined;
}

function readRecordsFromSpreadsheet(buffer: Buffer): Record<string, unknown>[] {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: false,
  });
}

function extractPrintableTextLinesFromPdf(buffer: Buffer): string[] {
  // Lightweight deterministic extraction for uncompressed text-based PDFs.
  // Never invents data; returns empty if PDF streams are compressed/scanned.
  const latin = buffer.toString("latin1");
  const matches = latin.match(/\(([^()]{3,160})\)\s*Tj/g) ?? [];
  const lines = matches
    .map((m) => m.replace(/^\(/, "").replace(/\)\s*Tj$/, "").trim())
    .filter((l) => /[a-zA-Z0-9]/.test(l));
  return lines;
}

export function parseSlotAllocationFile(
  buffer: Buffer,
  filename: string,
  mimeType: string
): ParseResult<ParsedSlotRow> {
  const lower = filename.toLowerCase();
  const isSpreadsheet =
    lower.endsWith(".xlsx") ||
    lower.endsWith(".xls") ||
    lower.endsWith(".csv") ||
    mimeType.includes("spreadsheet") ||
    mimeType.includes("csv") ||
    mimeType.includes("excel");

  if (isSpreadsheet) {
    const records = readRecordsFromSpreadsheet(buffer);
    if (records.length === 0) {
      return {
        rows: [],
        status: "manual_review_required",
        provider: "xlsx-deterministic",
        notes: "No rows detected in the first sheet of the uploaded file.",
        rawPreview: [],
      };
    }

    const keys = Object.keys(records[0]);
    const slotKey = findColumnKey(keys, ["slotid", "slotnumber", "slotno", "slot"]);
    const teamKey = findColumnKey(keys, ["officialteamname", "teamname", "team", "squad", "name"]);
    const logoKey = findColumnKey(keys, ["teamlogo", "logourl", "logo"]);
    const groupKey = findColumnKey(keys, ["group", "grouplabel", "lobby", "pool"]);

    const rows: ParsedSlotRow[] = [];
    for (const rec of records) {
      const slotRaw = slotKey ? rec[slotKey] : undefined;
      const teamRaw = teamKey ? rec[teamKey] : undefined;
      const teamName = normalizeWhitespace(String(teamRaw ?? ""));
      const slotNumber = parseSlotNumber(slotRaw);

      if (!teamName && slotNumber === null) continue;

      rows.push({
        slotNumber,
        teamName,
        teamLogoUrl: logoKey ? normalizeWhitespace(String(rec[logoKey] ?? "")) || null : null,
        groupLabel: groupKey ? normalizeWhitespace(String(rec[groupKey] ?? "")) || null : null,
      });
    }

    return {
      rows,
      status: rows.length > 0 ? "extracted" : "manual_review_required",
      provider: "xlsx-deterministic",
      notes: `Parsed ${rows.length} slot allocation row(s) from ${filename}.`,
      rawPreview: records.slice(0, 25),
    };
  }

  if (lower.endsWith(".pdf") || mimeType === "application/pdf") {
    const lines = extractPrintableTextLinesFromPdf(buffer);
    const rows: ParsedSlotRow[] = [];
    for (const line of lines) {
      const match = line.match(/^\s*(?:slot\s*)?#?(\d{1,3})[\s,|\t:-]+(.+)$/i);
      if (match) {
        rows.push({
          slotNumber: parseSlotNumber(match[1]),
          teamName: normalizeWhitespace(match[2]),
          teamLogoUrl: null,
          groupLabel: null,
        });
      }
    }

    if (rows.length > 0) {
      return {
        rows,
        status: "partial",
        provider: "pdf-text-deterministic",
        notes: `Extracted ${rows.length} candidate row(s) from PDF text. Please verify every slot and team name.`,
        rawPreview: lines.slice(0, 40),
      };
    }

    return {
      rows: [],
      status: "manual_review_required",
      provider: "pdf-text-deterministic",
      notes:
        "This PDF appears to be scanned or uses compressed streams. Source file is preserved; add or import rows manually.",
      rawPreview: [],
    };
  }

  return {
    rows: [],
    status: "manual_review_required",
    provider: "none",
    notes:
      "Image slot sheet saved in private storage. Connect GEMINI_API_KEY or OPENAI_API_KEY for automated OCR extraction, or enter rows manually below.",
    rawPreview: [],
  };
}

export function parseAttendanceFile(
  buffer: Buffer,
  filename: string,
  mimeType: string
): ParseResult<ParsedAttendanceRow> {
  const lower = filename.toLowerCase();
  const isSpreadsheet =
    lower.endsWith(".xlsx") ||
    lower.endsWith(".xls") ||
    lower.endsWith(".csv") ||
    mimeType.includes("spreadsheet") ||
    mimeType.includes("csv") ||
    mimeType.includes("excel");

  if (isSpreadsheet) {
    const records = readRecordsFromSpreadsheet(buffer);
    if (records.length === 0) {
      return {
        rows: [],
        status: "manual_review_required",
        provider: "xlsx-deterministic",
        notes: "No rows detected in the first sheet of the uploaded attendance file.",
        rawPreview: [],
      };
    }

    const keys = Object.keys(records[0]);
    const slotKey = findColumnKey(keys, ["slotid", "slotnumber", "slotno", "slot"]);
    const ignKey = findColumnKey(keys, [
      "playerign",
      "playeringamename",
      "ign",
      "playername",
      "gamertag",
      "player",
    ]);
    const pidKey = findColumnKey(keys, ["playerid", "externalid", "uid", "id"]);
    const subKey = findColumnKey(keys, ["substitute", "issub", "sub", "role", "reserve"]);

    const rows: ParsedAttendanceRow[] = [];
    for (const rec of records) {
      const playerIgn = normalizeWhitespace(String(ignKey ? rec[ignKey] ?? "" : ""));
      const slotNumber = parseSlotNumber(slotKey ? rec[slotKey] : null);
      if (!playerIgn && slotNumber === null) continue;

      rows.push({
        slotNumber,
        playerIgn,
        externalPlayerId: pidKey ? normalizeWhitespace(String(rec[pidKey] ?? "")) || null : null,
        isSubstitute: subKey ? parseBooleanSub(rec[subKey]) : false,
      });
    }

    return {
      rows,
      status: rows.length > 0 ? "extracted" : "manual_review_required",
      provider: "xlsx-deterministic",
      notes: `Parsed ${rows.length} player attendance row(s) from ${filename}.`,
      rawPreview: records.slice(0, 40),
    };
  }

  if (lower.endsWith(".pdf") || mimeType === "application/pdf") {
    const lines = extractPrintableTextLinesFromPdf(buffer);
    const rows: ParsedAttendanceRow[] = [];
    for (const line of lines) {
      const match = line.match(/^\s*(?:slot\s*)?#?(\d{1,3})[\s,|\t:-]+(.+)$/i);
      if (match) {
        rows.push({
          slotNumber: parseSlotNumber(match[1]),
          playerIgn: normalizeWhitespace(match[2]),
          externalPlayerId: null,
          isSubstitute: /\bsub\b/i.test(line),
        });
      }
    }

    if (rows.length > 0) {
      return {
        rows,
        status: "partial",
        provider: "pdf-text-deterministic",
        notes: `Extracted ${rows.length} candidate attendance row(s) from PDF text. Please verify before reconciliation.`,
        rawPreview: lines.slice(0, 40),
      };
    }

    return {
      rows: [],
      status: "manual_review_required",
      provider: "pdf-text-deterministic",
      notes:
        "PDF appears scanned or compressed. Source file preserved securely; enter attendance rows manually or upload CSV/XLSX.",
      rawPreview: [],
    };
  }

  return {
    rows: [],
    status: "manual_review_required",
    provider: "none",
    notes:
      "Image attendance sheet saved securely. Configure GEMINI_API_KEY or OPENAI_API_KEY for automated OCR extraction, or enter players manually.",
    rawPreview: [],
  };
}
