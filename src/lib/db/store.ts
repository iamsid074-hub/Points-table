import { createHash, randomUUID } from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import type {
  AttendanceRecord,
  DatabaseState,
  ExtractedResult,
  Match,
  MatchApproval,
  MatchRevision,
  MatchUpload,
  MatchWorkspacePayload,
  PlayerAlias,
  PlayerMatchMapping,
  SlotAllocation,
  StandingRow,
  TeamMatchResult,
  Tournament,
  UploadKind,
} from "@/lib/types";
import { createInitialSeedState } from "@/lib/db/seed";
import { normalizePlayerIgn, normalizeTeamName } from "@/lib/engine/normalize";
import {
  collectMatchValidationIssues,
  validateAttendanceRecords,
  validateSlotAllocations,
} from "@/lib/engine/validators";
import {
  buildReconciliationSummary,
  reconcileMatchResults,
} from "@/lib/engine/reconciliation";
import {
  calculateOverallStandings,
  calculateTeamMatchResults,
} from "@/lib/engine/scoring";
import { getConfiguredOcrProvider } from "@/lib/extraction/ocr-adapter";

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), "pointstable-data")
  : path.resolve(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "pointstable.json");
const UPLOAD_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), "pointstable-uploads")
  : path.resolve(
      process.cwd(),
      process.env.PRIVATE_UPLOAD_DIR || ".data/uploads"
    );

const globalForDb = globalThis as unknown as {
  __ptMemoryDb?: DatabaseState;
};

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export function readDb(): DatabaseState {
  try {
    ensureDirs();
    if (!fs.existsSync(DB_FILE)) {
      const seeded = globalForDb.__ptMemoryDb ?? createInitialSeedState();
      writeDb(seeded);
      return seeded;
    }
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as DatabaseState;
    globalForDb.__ptMemoryDb = parsed;
    return parsed;
  } catch {
    if (!globalForDb.__ptMemoryDb) {
      globalForDb.__ptMemoryDb = createInitialSeedState();
    }
    return globalForDb.__ptMemoryDb;
  }
}

export function writeDb(state: DatabaseState): void {
  globalForDb.__ptMemoryDb = state;
  try {
    ensureDirs();
    const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), "utf8");
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    // Fallback to in-memory store if filesystem is read-only
  }
}

export function savePrivateUploadFile(params: {
  tournamentId: string;
  matchId: string;
  kind: UploadKind;
  originalFilename: string;
  buffer: Buffer;
}): { storagePath: string; sha256Hash: string } {
  ensureDirs();
  const sha256Hash = createHash("sha256").update(params.buffer).digest("hex");
  const safeExt = path
    .extname(params.originalFilename)
    .replace(/[^a-zA-Z0-9.]/g, "")
    .slice(0, 12);
  const relPath = path.join(
    params.tournamentId,
    params.matchId,
    params.kind,
    `${sha256Hash.slice(0, 16)}-${randomUUID().slice(0, 8)}${safeExt}`
  );
  const absPath = path.join(UPLOAD_DIR, relPath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, params.buffer);
  return {
    storagePath: relPath.replace(/\\/g, "/"),
    sha256Hash,
  };
}

export function readPrivateUploadFile(storagePath: string): Buffer | null {
  const normalized = path.normalize(storagePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const absPath = path.resolve(UPLOAD_DIR, normalized);
  if (!absPath.startsWith(UPLOAD_DIR)) {
    return null;
  }
  if (!fs.existsSync(absPath)) {
    return null;
  }
  return fs.readFileSync(absPath);
}

export function appendRevision(
  db: DatabaseState,
  params: {
    tournamentId: string;
    matchId: string;
    action: string;
    summary: string;
    actorName?: string;
    payloadSnapshot?: unknown;
    isImmutable?: boolean;
  }
): MatchRevision {
  const existing = db.revisions.filter((r) => r.matchId === params.matchId);
  const maxRev = existing.reduce((acc, r) => Math.max(acc, r.revisionNumber), 0);
  const nextRev = params.isImmutable ? maxRev + 1 : Math.max(1, maxRev);

  const rev: MatchRevision = {
    id: randomUUID(),
    tournamentId: params.tournamentId,
    matchId: params.matchId,
    revisionNumber: nextRev,
    action: params.action,
    summary: params.summary,
    actorName: params.actorName ?? "Tournament Organizer",
    payloadSnapshot: params.payloadSnapshot ?? {},
    isImmutable: Boolean(params.isImmutable),
    createdAt: new Date().toISOString(),
  };
  db.revisions.unshift(rev);
  return rev;
}

export function listTournamentsAndMatches(): {
  tournaments: Tournament[];
  matches: Match[];
  standingsByTournament: Record<string, StandingRow[]>;
} {
  const db = readDb();
  const standingsByTournament: Record<string, StandingRow[]> = {};
  for (const t of db.tournaments) {
    const tMatches = db.matches.filter((m) => m.tournamentId === t.id);
    const tResults = db.teamResults.filter((r) => r.tournamentId === t.id);
    const tSlots = db.slotAllocations.filter((s) => s.tournamentId === t.id);
    standingsByTournament[t.id] = calculateOverallStandings({
      matches: tMatches,
      teamResults: tResults,
      scoringRule: t.scoringRule,
      slotAllocations: tSlots,
    });
  }
  return {
    tournaments: db.tournaments,
    matches: db.matches,
    standingsByTournament,
  };
}

export function updateTournamentSettings(params: {
  tournamentId: string;
  name?: string;
  region?: string;
  seasonLabel?: string;
  minRosterSize?: number;
  maxRosterSize?: number;
  pointsPerKill?: number;
  firstPlacePoints?: number;
}): Tournament | null {
  const db = readDb();
  const t = db.tournaments.find((item) => item.id === params.tournamentId);
  if (!t) return null;

  if (params.name !== undefined && params.name.trim()) {
    t.name = params.name.trim();
  }
  if (params.region !== undefined && params.region.trim()) {
    t.region = params.region.trim();
  }
  if (params.seasonLabel !== undefined && params.seasonLabel.trim()) {
    t.seasonLabel = params.seasonLabel.trim();
  }
  if (
    params.minRosterSize !== undefined &&
    params.minRosterSize >= 1 &&
    params.minRosterSize <= t.maxRosterSize
  ) {
    t.minRosterSize = params.minRosterSize;
  }
  if (
    params.maxRosterSize !== undefined &&
    params.maxRosterSize >= t.minRosterSize &&
    params.maxRosterSize <= 12
  ) {
    t.maxRosterSize = params.maxRosterSize;
  }
  if (params.pointsPerKill !== undefined && params.pointsPerKill >= 0) {
    t.scoringRule.pointsPerKill = params.pointsPerKill;
  }
  if (params.firstPlacePoints !== undefined && params.firstPlacePoints >= 0) {
    t.scoringRule.placementPoints["1"] = params.firstPlacePoints;
  }

  writeDb(db);
  return t;
}

export function getMatchWorkspace(matchId: string): MatchWorkspacePayload | null {
  const db = readDb();
  const match = db.matches.find((m) => m.id === matchId);
  if (!match) return null;
  const tournament = db.tournaments.find((t) => t.id === match.tournamentId);
  if (!tournament) return null;

  const uploads = db.uploads
    .filter((u) => u.matchId === match.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const slotAllocations = validateSlotAllocations(
    db.slotAllocations
      .filter(
        (s) =>
          s.matchId === match.id &&
          s.allocationVersion === match.allocationVersion
      )
      .sort((a, b) => (a.slotNumber ?? 999) - (b.slotNumber ?? 999))
  );

  const attendanceRecords = validateAttendanceRecords(
    db.attendanceRecords.filter((a) => a.matchId === match.id),
    slotAllocations,
    tournament
  );

  const extractedResults = db.extractedResults
    .filter((e) => e.matchId === match.id)
    .sort((a, b) => a.sourceRowIndex - b.sourceRowIndex);

  const aliases = db.aliases.filter((a) => a.tournamentId === tournament.id);

  const existingMappings = db.mappings.filter((m) => m.matchId === match.id);
  const mappings = reconcileMatchResults({
    tournamentId: tournament.id,
    matchId: match.id,
    slotAllocations,
    attendanceRecords,
    extractedResults,
    existingMappings,
    aliases,
  });

  const placementOverrides = db.teamPlacementOverrides[match.id] ?? {};

  const activeRevision = match.publishedRevision ?? 1;
  const teamResults =
    match.status === "published" && match.publishedRevision !== null
      ? db.teamResults
          .filter(
            (r) =>
              r.matchId === match.id &&
              r.revisionNumber === match.publishedRevision
          )
          .sort((a, b) => (a.rankPosition ?? 999) - (b.rankPosition ?? 999))
      : calculateTeamMatchResults({
          tournamentId: tournament.id,
          matchId: match.id,
          revisionNumber: activeRevision,
          scoringRule: tournament.scoringRule,
          slotAllocations,
          attendanceRecords,
          extractedResults,
          mappings,
          placementOverrides,
        });

  const { blockingIssues, warnings } = collectMatchValidationIssues({
    slotAllocations,
    attendanceRecords,
    extractedResults,
    mappings,
    teamResults,
  });

  const summary = buildReconciliationSummary({
    extractedResults,
    mappings,
    blockingIssuesCount: blockingIssues.length,
    warningsCount: warnings.length,
    matchStatus: match.status,
  });

  const approvals = db.approvals
    .filter((a) => a.matchId === match.id)
    .sort((a, b) => b.revisionNumber - a.revisionNumber);

  const revisions = db.revisions
    .filter((r) => r.matchId === match.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const ocr = getConfiguredOcrProvider();

  return {
    tournament,
    match,
    uploads,
    slotAllocations,
    attendanceRecords,
    extractedResults,
    mappings,
    teamResults,
    approvals,
    revisions,
    aliases,
    summary,
    blockingIssues,
    warnings,
    ocrProviderConfigured: ocr.configured,
    ocrProviderName: ocr.name,
  };
}

export function createMatch(params: {
  tournamentId: string;
  title: string;
  mapName: string;
  scheduledAt?: string;
}): Match {
  const db = readDb();
  const existing = db.matches.filter((m) => m.tournamentId === params.tournamentId);
  const nextNumber =
    existing.reduce((acc, m) => Math.max(acc, m.matchNumber), 0) + 1;
  const now = new Date().toISOString();

  const match: Match = {
    id: `match-${randomUUID().slice(0, 8)}`,
    tournamentId: params.tournamentId,
    matchNumber: nextNumber,
    title: params.title.trim() || `Match ${nextNumber}`,
    mapName: params.mapName.trim() || "Erangel",
    scheduledAt: params.scheduledAt || now,
    status: "draft",
    allocationVersion: 1,
    currentStep: 1,
    publishedRevision: null,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  db.matches.push(match);
  appendRevision(db, {
    tournamentId: match.tournamentId,
    matchId: match.id,
    action: "CREATE_MATCH",
    summary: `Created match "${match.title}" (${match.mapName}).`,
  });
  writeDb(db);
  return match;
}

export function ensureMatchExists(params: {
  id: string;
  tournamentId?: string;
  matchNumber?: number;
  title?: string;
  mapName?: string;
}): Match {
  const db = readDb();
  const existing = db.matches.find((m) => m.id === params.id);
  if (existing) return existing;

  const fallbackTournamentId =
    params.tournamentId || db.tournaments[0]?.id || "tour-apex-s4";
  const tMatches = db.matches.filter(
    (m) => m.tournamentId === fallbackTournamentId
  );
  const nextNumber =
    params.matchNumber ||
    tMatches.reduce((acc, m) => Math.max(acc, m.matchNumber), 0) + 1;
  const now = new Date().toISOString();

  const hydrated: Match = {
    id: params.id,
    tournamentId: fallbackTournamentId,
    matchNumber: nextNumber,
    title: params.title?.trim() || `Match ${nextNumber}`,
    mapName: params.mapName?.trim() || "Erangel",
    scheduledAt: now,
    status: "draft",
    allocationVersion: 1,
    currentStep: 1,
    publishedRevision: null,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  db.matches.push(hydrated);
  writeDb(db);
  return hydrated;
}

export function updateMatchMeta(
  matchId: string,
  patch: Partial<Pick<Match, "currentStep" | "status" | "title" | "mapName">>
): Match | null {
  const db = readDb();
  const match = db.matches.find((m) => m.id === matchId);
  if (!match) return null;

  if (patch.currentStep !== undefined) match.currentStep = patch.currentStep;
  if (patch.status !== undefined && match.status !== "published") {
    match.status = patch.status;
  }
  if (patch.title !== undefined) match.title = patch.title;
  if (patch.mapName !== undefined) match.mapName = patch.mapName;
  match.updatedAt = new Date().toISOString();

  writeDb(db);
  return match;
}

export function saveSlotAllocations(params: {
  matchId: string;
  rows: Array<{
    id?: string;
    slotNumber: number | null;
    teamName: string;
    teamLogoUrl?: string | null;
    groupLabel?: string | null;
  }>;
  uploadId?: string | null;
  createNewVersion?: boolean;
  actorName?: string;
}): SlotAllocation[] | null {
  const db = readDb();
  const match = db.matches.find((m) => m.id === params.matchId);
  if (!match) return null;

  const targetVersion = params.createNewVersion
    ? match.allocationVersion + 1
    : match.allocationVersion;

  if (params.createNewVersion) {
    match.allocationVersion = targetVersion;
  } else {
    db.slotAllocations = db.slotAllocations.filter(
      (s) =>
        !(
          s.matchId === match.id &&
          s.allocationVersion === targetVersion
        )
    );
  }

  const now = new Date().toISOString();
  const raw: SlotAllocation[] = params.rows.map((r) => ({
    id: r.id && !params.createNewVersion ? r.id : randomUUID(),
    tournamentId: match.tournamentId,
    matchId: match.id,
    uploadId: params.uploadId ?? null,
    allocationVersion: targetVersion,
    slotNumber: r.slotNumber,
    teamName: r.teamName.trim(),
    normalizedTeamName: normalizeTeamName(r.teamName),
    teamLogoUrl: r.teamLogoUrl ?? null,
    groupLabel: r.groupLabel ?? null,
    isManualOverride: true,
    validationFlags: [],
    updatedAt: now,
  }));

  const validated = validateSlotAllocations(raw);
  db.slotAllocations.push(...validated);
  match.updatedAt = now;

  appendRevision(db, {
    tournamentId: match.tournamentId,
    matchId: match.id,
    action: "SAVE_SLOT_ALLOCATIONS",
    summary: `Saved ${validated.length} slot allocation row(s) (version v${targetVersion}).`,
    actorName: params.actorName,
  });

  writeDb(db);
  return validated;
}

export function saveAttendanceRecords(params: {
  matchId: string;
  rows: Array<{
    id?: string;
    slotNumber: number | null;
    playerIgn: string;
    externalPlayerId?: string | null;
    isSubstitute?: boolean;
  }>;
  uploadId?: string | null;
  actorName?: string;
}): AttendanceRecord[] | null {
  const db = readDb();
  const match = db.matches.find((m) => m.id === params.matchId);
  if (!match) return null;
  const tournament = db.tournaments.find((t) => t.id === match.tournamentId);
  if (!tournament) return null;

  const currentSlots = db.slotAllocations.filter(
    (s) =>
      s.matchId === match.id && s.allocationVersion === match.allocationVersion
  );

  db.attendanceRecords = db.attendanceRecords.filter(
    (a) => a.matchId !== match.id
  );

  const now = new Date().toISOString();
  const raw: AttendanceRecord[] = params.rows.map((r) => ({
    id: r.id || randomUUID(),
    tournamentId: match.tournamentId,
    matchId: match.id,
    uploadId: params.uploadId ?? null,
    slotAllocationId: null,
    slotNumber: r.slotNumber,
    playerIgn: r.playerIgn.trim(),
    normalizedIgn: normalizePlayerIgn(r.playerIgn),
    externalPlayerId: r.externalPlayerId?.trim() || null,
    isSubstitute: Boolean(r.isSubstitute),
    isManualOverride: true,
    validationFlags: [],
    updatedAt: now,
  }));

  const validated = validateAttendanceRecords(raw, currentSlots, tournament);
  db.attendanceRecords.push(...validated);
  match.updatedAt = now;

  appendRevision(db, {
    tournamentId: match.tournamentId,
    matchId: match.id,
    action: "SAVE_ATTENDANCE",
    summary: `Saved ${validated.length} attendance record(s).`,
    actorName: params.actorName,
  });

  writeDb(db);
  return validated;
}

export function recordMatchUpload(upload: Omit<MatchUpload, "id" | "createdAt">): {
  upload: MatchUpload;
  duplicate: boolean;
} {
  const db = readDb();
  const existing = db.uploads.find(
    (u) =>
      u.matchId === upload.matchId &&
      u.kind === upload.kind &&
      u.sha256Hash === upload.sha256Hash
  );
  if (existing) {
    return { upload: existing, duplicate: true };
  }

  const created: MatchUpload = {
    ...upload,
    id: randomUUID(),
    createdAt: new Date().toISOString(),
  };
  db.uploads.push(created);
  writeDb(db);
  return { upload: created, duplicate: false };
}

export function deleteMatchUpload(uploadId: string): {
  ok: boolean;
  matchId?: string;
  error?: string;
} {
  const db = readDb();
  const upload = db.uploads.find((u) => u.id === uploadId);
  if (!upload) {
    return { ok: false, error: "Upload not found" };
  }
  const match = db.matches.find((m) => m.id === upload.matchId);
  if (match?.status === "published") {
    return { ok: false, error: "Cannot delete uploads from a published match" };
  }

  db.uploads = db.uploads.filter((u) => u.id !== uploadId);

  const removedExtractedIds = new Set(
    db.extractedResults
      .filter((e) => e.uploadId === uploadId)
      .map((e) => e.id)
  );
  if (removedExtractedIds.size > 0) {
    db.extractedResults = db.extractedResults.filter(
      (e) => e.uploadId !== uploadId
    );
    db.mappings = db.mappings.filter(
      (m) => !removedExtractedIds.has(m.extractedResultId)
    );
  }

  appendRevision(db, {
    tournamentId: upload.tournamentId,
    matchId: upload.matchId,
    action: "DELETE_UPLOAD",
    summary: `Removed uploaded file "${upload.originalFilename}" (${upload.kind}).`,
  });

  writeDb(db);
  if (removedExtractedIds.size > 0) {
    runAndPersistReconciliation(upload.matchId);
  }
  return { ok: true, matchId: upload.matchId };
}

export function addExtractedResults(params: {
  matchId: string;
  uploadId: string | null;
  rows: Array<{
    ocrPlayerIgn: string | null;
    eliminations: number | null;
    squadPlacement: number | null;
    damage?: number | null;
    assists?: number | null;
    survivalSeconds?: number | null;
    confidence?: number | null;
    rawText?: string | null;
    isUnreadable?: boolean;
    metadata?: Record<string, string | number | null>;
  }>;
  replaceExisting?: boolean;
  actionSummary?: string;
}): ExtractedResult[] | null {
  const db = readDb();
  const match = db.matches.find((m) => m.id === params.matchId);
  if (!match) return null;

  if (params.replaceExisting) {
    db.extractedResults = db.extractedResults.filter(
      (e) => e.matchId !== match.id
    );
    db.mappings = db.mappings.filter((m) => m.matchId !== match.id);
  }

  const startIdx = db.extractedResults.filter(
    (e) => e.matchId === match.id
  ).length;
  const now = new Date().toISOString();

  const created: ExtractedResult[] = params.rows.map((r, idx) => ({
    id: randomUUID(),
    tournamentId: match.tournamentId,
    matchId: match.id,
    uploadId: params.uploadId,
    sourceRowIndex: startIdx + idx,
    ocrPlayerIgn: r.ocrPlayerIgn?.trim() || null,
    normalizedOcrIgn: r.ocrPlayerIgn ? normalizePlayerIgn(r.ocrPlayerIgn) : null,
    eliminations:
      r.eliminations === null || r.eliminations === undefined
        ? null
        : Math.max(0, Math.floor(r.eliminations)),
    squadPlacement:
      r.squadPlacement === null || r.squadPlacement === undefined
        ? null
        : Math.max(1, Math.floor(r.squadPlacement)),
    damage: r.damage ?? null,
    assists: r.assists ?? null,
    survivalSeconds: r.survivalSeconds ?? null,
    confidence: r.confidence ?? null,
    rawText: r.rawText ?? null,
    metadata: r.metadata ?? {},
    isUnreadable: Boolean(r.isUnreadable),
    createdAt: now,
  }));

  db.extractedResults.push(...created);
  match.status = "processing";
  match.updatedAt = now;

  appendRevision(db, {
    tournamentId: match.tournamentId,
    matchId: match.id,
    action: "ADD_EXTRACTED_RESULTS",
    summary:
      params.actionSummary ??
      `Added ${created.length} extracted player result row(s).`,
  });

  writeDb(db);
  return created;
}

export function runAndPersistReconciliation(matchId: string): boolean {
  const db = readDb();
  const match = db.matches.find((m) => m.id === matchId);
  if (!match) return false;

  const slots = db.slotAllocations.filter(
    (s) =>
      s.matchId === match.id && s.allocationVersion === match.allocationVersion
  );
  const attendance = db.attendanceRecords.filter((a) => a.matchId === match.id);
  const extracted = db.extractedResults.filter((e) => e.matchId === match.id);
  const existing = db.mappings.filter((m) => m.matchId === match.id);
  const aliases = db.aliases.filter((a) => a.tournamentId === match.tournamentId);

  const reconciled = reconcileMatchResults({
    tournamentId: match.tournamentId,
    matchId: match.id,
    slotAllocations: slots,
    attendanceRecords: attendance,
    extractedResults: extracted,
    existingMappings: existing,
    aliases,
  });

  db.mappings = db.mappings
    .filter((m) => m.matchId !== match.id)
    .concat(reconciled);

  match.updatedAt = new Date().toISOString();
  appendRevision(db, {
    tournamentId: match.tournamentId,
    matchId: match.id,
    action: "RUN_RECONCILIATION",
    summary: `Ran deterministic reconciliation on ${extracted.length} extracted record(s).`,
  });

  writeDb(db);
  return true;
}

export function resolvePlayerMapping(params: {
  matchId: string;
  extractedResultId: string;
  action: "confirm" | "reject" | "manual_map";
  attendanceRecordId?: string | null;
  note?: string;
  actorName?: string;
  saveAsAlias?: boolean;
}): PlayerMatchMapping | null {
  const db = readDb();
  const match = db.matches.find((m) => m.id === params.matchId);
  if (!match) return null;

  const ext = db.extractedResults.find(
    (e) => e.id === params.extractedResultId && e.matchId === match.id
  );
  if (!ext) return null;

  let mapping = db.mappings.find(
    (m) => m.extractedResultId === params.extractedResultId
  );
  const now = new Date().toISOString();

  if (!mapping) {
    mapping = {
      id: randomUUID(),
      tournamentId: match.tournamentId,
      matchId: match.id,
      extractedResultId: ext.id,
      attendanceRecordId: null,
      slotAllocationId: null,
      method: "unmatched",
      status: "pending_review",
      similarityScore: null,
      candidates: [],
      resolutionNote: null,
      resolvedBy: null,
      resolvedAt: null,
      updatedAt: now,
    };
    db.mappings.push(mapping);
  }

  if (params.action === "reject") {
    mapping.status = "rejected";
    mapping.attendanceRecordId = null;
    mapping.slotAllocationId = null;
    mapping.resolutionNote = params.note || "Rejected by organizer.";
    mapping.resolvedBy = params.actorName ?? "Tournament Organizer";
    mapping.resolvedAt = now;
    mapping.updatedAt = now;
  } else {
    const targetAttId =
      params.attendanceRecordId ?? mapping.attendanceRecordId ?? null;
    const att = targetAttId
      ? db.attendanceRecords.find((a) => a.id === targetAttId)
      : undefined;
    if (!att) return null;

    mapping.attendanceRecordId = att.id;
    mapping.slotAllocationId = att.slotAllocationId;
    mapping.method = params.action === "manual_map" ? "manual" : mapping.method;
    mapping.status = "confirmed";
    mapping.resolutionNote =
      params.note || `Confirmed identity mapping to "${att.playerIgn}".`;
    mapping.resolvedBy = params.actorName ?? "Tournament Organizer";
    mapping.resolvedAt = now;
    mapping.updatedAt = now;

    if (params.saveAsAlias && ext.ocrPlayerIgn) {
      const normAlias = normalizePlayerIgn(ext.ocrPlayerIgn);
      const already = db.aliases.find(
        (a) =>
          a.tournamentId === match.tournamentId &&
          a.normalizedAlias === normAlias
      );
      if (!already && normAlias && normAlias !== normalizePlayerIgn(att.playerIgn)) {
        db.aliases.push({
          id: randomUUID(),
          tournamentId: match.tournamentId,
          canonicalIgn: att.playerIgn,
          aliasIgn: ext.ocrPlayerIgn,
          normalizedAlias: normAlias,
        });
      }
    }
  }

  appendRevision(db, {
    tournamentId: match.tournamentId,
    matchId: match.id,
    action: "RESOLVE_MAPPING",
    summary: `Organizer ${params.action} for OCR row "${ext.ocrPlayerIgn ?? "blank"}".`,
    actorName: params.actorName,
  });

  writeDb(db);
  return mapping;
}

export function updateExtractedResultRow(params: {
  matchId: string;
  extractedResultId: string;
  ocrPlayerIgn?: string | null;
  eliminations?: number | null;
  squadPlacement?: number | null;
  damage?: number | null;
  reason?: string;
}): ExtractedResult | null {
  const db = readDb();
  const ext = db.extractedResults.find(
    (e) => e.id === params.extractedResultId && e.matchId === params.matchId
  );
  if (!ext) return null;

  if (params.ocrPlayerIgn !== undefined) {
    ext.ocrPlayerIgn = params.ocrPlayerIgn?.trim() || null;
    ext.normalizedOcrIgn = ext.ocrPlayerIgn
      ? normalizePlayerIgn(ext.ocrPlayerIgn)
      : null;
    if (ext.ocrPlayerIgn) ext.isUnreadable = false;
  }
  if (params.eliminations !== undefined) {
    ext.eliminations =
      params.eliminations === null
        ? null
        : Math.max(0, Math.floor(params.eliminations));
  }
  if (params.squadPlacement !== undefined) {
    ext.squadPlacement =
      params.squadPlacement === null
        ? null
        : Math.max(1, Math.floor(params.squadPlacement));
  }
  if (params.damage !== undefined) {
    ext.damage = params.damage;
  }
  ext.metadata = {
    ...ext.metadata,
    manualOverride: true,
    overrideReason: params.reason || "Organizer review correction",
  };

  appendRevision(db, {
    tournamentId: ext.tournamentId,
    matchId: ext.matchId,
    action: "OVERRIDE_EXTRACTED_STAT",
    summary: `Updated stat row for "${ext.ocrPlayerIgn ?? "blank"}" (elims=${
      ext.eliminations === null ? "NULL" : ext.eliminations
    }).`,
  });

  writeDb(db);
  return ext;
}

export function setTeamPlacementOverride(params: {
  matchId: string;
  slotAllocationId: string;
  placement: number | null;
}): void {
  const db = readDb();
  const match = db.matches.find((m) => m.id === params.matchId);
  if (!match) return;

  if (!db.teamPlacementOverrides[match.id]) {
    db.teamPlacementOverrides[match.id] = {};
  }
  db.teamPlacementOverrides[match.id][params.slotAllocationId] = params.placement;

  const slot = db.slotAllocations.find((s) => s.id === params.slotAllocationId);
  appendRevision(db, {
    tournamentId: match.tournamentId,
    matchId: match.id,
    action: "OVERRIDE_TEAM_PLACEMENT",
    summary: `Updated squad placement for "${slot?.teamName ?? params.slotAllocationId}" to ${
      params.placement === null ? "unassigned" : `#${params.placement}`
    }.`,
  });

  writeDb(db);
}

export function approveAndPublishMatch(params: {
  matchId: string;
  approvedByName: string;
  approvalNote?: string;
}): {
  ok: boolean;
  error?: string;
  blockingIssues?: ReturnType<typeof collectMatchValidationIssues>["blockingIssues"];
  approval?: MatchApproval;
  teamResults?: TeamMatchResult[];
} {
  const workspace = getMatchWorkspace(params.matchId);
  if (!workspace) {
    return { ok: false, error: "Match not found." };
  }

  if (workspace.match.status === "published") {
    return {
      ok: false,
      error: `Match is already published (immutable Revision #${workspace.match.publishedRevision}). Duplicate publication is blocked.`,
    };
  }

  if (workspace.blockingIssues.length > 0) {
    return {
      ok: false,
      error: `Cannot publish while ${workspace.blockingIssues.length} blocking validation issue(s) remain unresolved.`,
      blockingIssues: workspace.blockingIssues,
    };
  }

  const db = readDb();
  const match = db.matches.find((m) => m.id === params.matchId);
  if (!match) return { ok: false, error: "Match not found." };

  const existingApprovals = db.approvals.filter((a) => a.matchId === match.id);
  const nextRevision =
    existingApprovals.reduce((acc, a) => Math.max(acc, a.revisionNumber), 0) + 1;

  const verifiedTeamResults = calculateTeamMatchResults({
    tournamentId: workspace.tournament.id,
    matchId: match.id,
    revisionNumber: nextRevision,
    scoringRule: workspace.tournament.scoringRule,
    slotAllocations: workspace.slotAllocations,
    attendanceRecords: workspace.attendanceRecords,
    extractedResults: workspace.extractedResults,
    mappings: workspace.mappings,
    placementOverrides: db.teamPlacementOverrides[match.id] ?? {},
  });

  const checksum = createHash("sha256")
    .update(JSON.stringify(verifiedTeamResults))
    .digest("hex");

  const now = new Date().toISOString();

  const approval: MatchApproval = {
    id: randomUUID(),
    tournamentId: workspace.tournament.id,
    matchId: match.id,
    revisionNumber: nextRevision,
    approvedBy: "organizer-session",
    approvedByName: params.approvedByName.trim() || "Lead Organizer",
    approvalNote: params.approvalNote?.trim() || null,
    blockingIssuesCount: 0,
    warningsCount: workspace.warnings.length,
    scoringRuleSnapshot: workspace.tournament.scoringRule,
    checksumSha256: checksum,
    approvedAt: now,
  };

  // Persist immutable approved snapshot
  db.teamResults = db.teamResults
    .filter(
      (r) => !(r.matchId === match.id && r.revisionNumber === nextRevision)
    )
    .concat(verifiedTeamResults);

  db.playerStats.push(...verifiedTeamResults.flatMap((t) => t.players));
  db.approvals.push(approval);

  match.status = "published";
  match.publishedRevision = nextRevision;
  match.publishedAt = now;
  match.currentStep = 5;
  match.updatedAt = now;

  appendRevision(db, {
    tournamentId: workspace.tournament.id,
    matchId: match.id,
    action: "PUBLISH_MATCH",
    summary: `Approved and published immutable Revision #${nextRevision} (${verifiedTeamResults.length} teams, checksum ${checksum.slice(0, 12)}...).`,
    actorName: approval.approvedByName,
    payloadSnapshot: {
      revisionNumber: nextRevision,
      checksum,
      warningsCount: workspace.warnings.length,
    },
    isImmutable: true,
  });

  writeDb(db);
  return { ok: true, approval, teamResults: verifiedTeamResults };
}
