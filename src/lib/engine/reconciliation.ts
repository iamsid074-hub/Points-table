import { randomUUID } from "crypto";
import type {
  AttendanceRecord,
  ExtractedResult,
  MappingCandidate,
  PlayerAlias,
  PlayerMatchMapping,
  ReconciliationSummary,
  SlotAllocation,
} from "@/lib/types";
import {
  computeIgnSimilarity,
  normalizePlayerIgn,
} from "@/lib/engine/normalize";

const FUZZY_CANDIDATE_THRESHOLD = 0.58;
const AMBIGUOUS_MARGIN = 0.08;

/**
 * Deterministic reconciliation engine.
 * Never silently accepts ambiguous or fuzzy player matches.
 * Preserves existing organizer manual resolutions (confirm/reject/manual).
 */
export function reconcileMatchResults(params: {
  tournamentId: string;
  matchId: string;
  slotAllocations: SlotAllocation[];
  attendanceRecords: AttendanceRecord[];
  extractedResults: ExtractedResult[];
  existingMappings: PlayerMatchMapping[];
  aliases: PlayerAlias[];
}): PlayerMatchMapping[] {
  const slotById = new Map(params.slotAllocations.map((s) => [s.id, s]));
  const slotByNumber = new Map<number, SlotAllocation>();
  for (const s of params.slotAllocations) {
    if (s.slotNumber !== null) slotByNumber.set(s.slotNumber, s);
  }

  const attendanceById = new Map(
    params.attendanceRecords.map((a) => [a.id, a])
  );
  const existingByExtractedId = new Map(
    params.existingMappings.map((m) => [m.extractedResultId, m])
  );

  // Index aliases by normalized alias -> canonical normalized IGN
  const aliasMap = new Map<string, string>();
  for (const al of params.aliases) {
    aliasMap.set(al.normalizedAlias, normalizePlayerIgn(al.canonicalIgn));
  }

  // First pass: generate raw mapping proposals
  const proposed: PlayerMatchMapping[] = params.extractedResults.map((ext) => {
    const existing = existingByExtractedId.get(ext.id);
    if (
      existing &&
      (existing.status === "confirmed" ||
        existing.status === "rejected" ||
        existing.method === "manual")
    ) {
      // Refresh slot link in case slot allocations changed, keep organizer decision
      const att = existing.attendanceRecordId
        ? attendanceById.get(existing.attendanceRecordId)
        : undefined;
      const slot =
        (att?.slotAllocationId ? slotById.get(att.slotAllocationId) : undefined) ??
        (att?.slotNumber !== null && att?.slotNumber !== undefined
          ? slotByNumber.get(att.slotNumber)
          : undefined) ??
        (existing.slotAllocationId ? slotById.get(existing.slotAllocationId) : undefined);

      return {
        ...existing,
        slotAllocationId:
          existing.status === "rejected" ? null : slot?.id ?? existing.slotAllocationId,
      };
    }

    const ocrIgn = ext.ocrPlayerIgn?.trim() ?? "";
    const normOcr = normalizePlayerIgn(ocrIgn);
    const now = new Date().toISOString();

    if (!ocrIgn || ext.isUnreadable) {
      return {
        id: existing?.id ?? randomUUID(),
        tournamentId: params.tournamentId,
        matchId: params.matchId,
        extractedResultId: ext.id,
        attendanceRecordId: null,
        slotAllocationId: null,
        method: "unmatched",
        status: "pending_review",
        similarityScore: null,
        candidates: [],
        resolutionNote: "OCR player name is missing or unreadable.",
        resolvedBy: null,
        resolvedAt: null,
        updatedAt: now,
      };
    }

    const exactMatches: AttendanceRecord[] = [];
    const ciMatches: AttendanceRecord[] = [];
    const aliasMatches: AttendanceRecord[] = [];
    const fuzzyScored: MappingCandidate[] = [];

    const aliasCanonical = aliasMap.get(normOcr);

    for (const att of params.attendanceRecords) {
      const slot =
        (att.slotAllocationId ? slotById.get(att.slotAllocationId) : undefined) ??
        (att.slotNumber !== null ? slotByNumber.get(att.slotNumber) : undefined);
      const teamName = slot?.teamName ?? "Unassigned Slot";

      if (att.playerIgn.trim() === ocrIgn) {
        exactMatches.push(att);
        fuzzyScored.push({
          attendanceRecordId: att.id,
          playerIgn: att.playerIgn,
          slotNumber: att.slotNumber,
          teamName,
          similarityScore: 1,
          reason: "exact",
        });
      } else if (normalizePlayerIgn(att.playerIgn) === normOcr) {
        ciMatches.push(att);
        fuzzyScored.push({
          attendanceRecordId: att.id,
          playerIgn: att.playerIgn,
          slotNumber: att.slotNumber,
          teamName,
          similarityScore: 0.99,
          reason: "case_insensitive",
        });
      } else if (
        aliasCanonical &&
        normalizePlayerIgn(att.playerIgn) === aliasCanonical
      ) {
        aliasMatches.push(att);
        fuzzyScored.push({
          attendanceRecordId: att.id,
          playerIgn: att.playerIgn,
          slotNumber: att.slotNumber,
          teamName,
          similarityScore: 0.97,
          reason: "alias",
        });
      } else {
        const sim = computeIgnSimilarity(ocrIgn, att.playerIgn);
        if (sim >= FUZZY_CANDIDATE_THRESHOLD) {
          fuzzyScored.push({
            attendanceRecordId: att.id,
            playerIgn: att.playerIgn,
            slotNumber: att.slotNumber,
            teamName,
            similarityScore: Number(sim.toFixed(4)),
            reason: "fuzzy",
          });
        }
      }
    }

    fuzzyScored.sort((a, b) => b.similarityScore - a.similarityScore);
    const topCandidates = fuzzyScored.slice(0, 5);

    const resolveSlotId = (att: AttendanceRecord): string | null =>
      (att.slotAllocationId && slotById.get(att.slotAllocationId)?.id) ??
      (att.slotNumber !== null ? slotByNumber.get(att.slotNumber)?.id ?? null : null);

    // 1. Unique exact match -> auto_confirmed
    if (exactMatches.length === 1) {
      const att = exactMatches[0];
      return {
        id: existing?.id ?? randomUUID(),
        tournamentId: params.tournamentId,
        matchId: params.matchId,
        extractedResultId: ext.id,
        attendanceRecordId: att.id,
        slotAllocationId: resolveSlotId(att),
        method: "exact",
        status: "auto_confirmed",
        similarityScore: 1,
        candidates: topCandidates,
        resolutionNote: null,
        resolvedBy: "system:deterministic",
        resolvedAt: now,
        updatedAt: now,
      };
    }

    // 2. Conflicting multiple exact matches -> never silently accept
    if (exactMatches.length > 1) {
      return {
        id: existing?.id ?? randomUUID(),
        tournamentId: params.tournamentId,
        matchId: params.matchId,
        extractedResultId: ext.id,
        attendanceRecordId: null,
        slotAllocationId: null,
        method: "exact",
        status: "conflict",
        similarityScore: 1,
        candidates: topCandidates,
        resolutionNote: `Multiple attendance records share exact IGN "${ocrIgn}".`,
        resolvedBy: null,
        resolvedAt: null,
        updatedAt: now,
      };
    }

    // 3. Unique case-insensitive/normalized match -> auto_confirmed
    if (ciMatches.length === 1) {
      const att = ciMatches[0];
      return {
        id: existing?.id ?? randomUUID(),
        tournamentId: params.tournamentId,
        matchId: params.matchId,
        extractedResultId: ext.id,
        attendanceRecordId: att.id,
        slotAllocationId: resolveSlotId(att),
        method: "case_insensitive",
        status: "auto_confirmed",
        similarityScore: 0.99,
        candidates: topCandidates,
        resolutionNote: `Normalized match: "${ocrIgn}" → "${att.playerIgn}".`,
        resolvedBy: "system:deterministic",
        resolvedAt: now,
        updatedAt: now,
      };
    }

    // 4. Unique configured alias match -> auto_confirmed
    if (aliasMatches.length === 1) {
      const att = aliasMatches[0];
      return {
        id: existing?.id ?? randomUUID(),
        tournamentId: params.tournamentId,
        matchId: params.matchId,
        extractedResultId: ext.id,
        attendanceRecordId: att.id,
        slotAllocationId: resolveSlotId(att),
        method: "alias",
        status: "auto_confirmed",
        similarityScore: 0.97,
        candidates: topCandidates,
        resolutionNote: `Matched via configured alias to "${att.playerIgn}".`,
        resolvedBy: "system:alias",
        resolvedAt: now,
        updatedAt: now,
      };
    }

    // 5. Fuzzy candidates -> ALWAYS require manual organizer review
    if (topCandidates.length > 0) {
      const isAmbiguous =
        topCandidates.length >= 2 &&
        topCandidates[0].similarityScore - topCandidates[1].similarityScore <
          AMBIGUOUS_MARGIN;
      return {
        id: existing?.id ?? randomUUID(),
        tournamentId: params.tournamentId,
        matchId: params.matchId,
        extractedResultId: ext.id,
        attendanceRecordId: topCandidates[0].attendanceRecordId,
        slotAllocationId: null,
        method: "fuzzy_suggested",
        status: "pending_review",
        similarityScore: topCandidates[0].similarityScore,
        candidates: topCandidates,
        resolutionNote: isAmbiguous
          ? "Ambiguous match: multiple similar attendance IGNs found."
          : `Suggested match "${topCandidates[0].playerIgn}" (${Math.round(
              topCandidates[0].similarityScore * 100
            )}% similarity). Organizer confirmation required.`,
        resolvedBy: null,
        resolvedAt: null,
        updatedAt: now,
      };
    }

    // 6. Completely unmatched
    return {
      id: existing?.id ?? randomUUID(),
      tournamentId: params.tournamentId,
      matchId: params.matchId,
      extractedResultId: ext.id,
      attendanceRecordId: null,
      slotAllocationId: null,
      method: "unmatched",
      status: "pending_review",
      similarityScore: null,
      candidates: [],
      resolutionNote: "No matching attendance player found. Map manually or reject.",
      resolvedBy: null,
      resolvedAt: null,
      updatedAt: now,
    };
  });

  // Second pass: detect duplicate extracted records mapped to the SAME attendance record
  const mappedCounts = new Map<string, number>();
  for (const m of proposed) {
    if (
      m.attendanceRecordId &&
      (m.status === "auto_confirmed" || m.status === "confirmed")
    ) {
      mappedCounts.set(
        m.attendanceRecordId,
        (mappedCounts.get(m.attendanceRecordId) ?? 0) + 1
      );
    }
  }

  return proposed.map((m) => {
    if (
      m.attendanceRecordId &&
      m.status !== "rejected" &&
      (mappedCounts.get(m.attendanceRecordId) ?? 0) > 1
    ) {
      // Do not silently keep duplicates if not explicitly resolved by unique mapping
      return {
        ...m,
        status: "duplicate",
        resolutionNote:
          "Duplicate result record mapped to the same player. Reject the duplicate screenshot row or remap.",
      };
    }
    return m;
  });
}

export function buildReconciliationSummary(params: {
  extractedResults: ExtractedResult[];
  mappings: PlayerMatchMapping[];
  blockingIssuesCount: number;
  warningsCount: number;
  matchStatus: string;
}): ReconciliationSummary {
  const extById = new Map(params.extractedResults.map((e) => [e.id, e]));
  let exactIdentityMatches = 0;
  let caseInsensitiveMatches = 0;
  let aliasMatches = 0;
  let suggestedMatches = 0;
  let manualConfirmedMatches = 0;
  let unmatchedPlayers = 0;
  let duplicateRecords = 0;
  let conflictingIdentities = 0;
  let missingDataRecords = 0;
  const detectedTeamIds = new Set<string>();

  for (const m of params.mappings) {
    const ext = extById.get(m.extractedResultId);
    if (m.slotAllocationId && m.status !== "rejected") {
      detectedTeamIds.add(m.slotAllocationId);
    }
    if (m.status === "duplicate") {
      duplicateRecords += 1;
    } else if (m.status === "conflict") {
      conflictingIdentities += 1;
    } else if (m.status === "confirmed" && m.method === "manual") {
      manualConfirmedMatches += 1;
    } else if (m.method === "exact" && (m.status === "auto_confirmed" || m.status === "confirmed")) {
      exactIdentityMatches += 1;
    } else if (m.method === "case_insensitive" && (m.status === "auto_confirmed" || m.status === "confirmed")) {
      caseInsensitiveMatches += 1;
    } else if (m.method === "alias" && (m.status === "auto_confirmed" || m.status === "confirmed")) {
      aliasMatches += 1;
    } else if (m.method === "fuzzy_suggested" && m.status === "pending_review") {
      suggestedMatches += 1;
    } else if (m.method === "unmatched" && m.status !== "rejected") {
      unmatchedPlayers += 1;
    }

    if (m.status !== "rejected" && ext && (ext.isUnreadable || ext.eliminations === null || !ext.ocrPlayerIgn)) {
      missingDataRecords += 1;
    }
  }

  let processingStatus: ReconciliationSummary["processingStatus"] = "idle";
  if (params.matchStatus === "published") {
    processingStatus = "published";
  } else if (params.extractedResults.length === 0) {
    processingStatus = "idle";
  } else if (params.blockingIssuesCount > 0) {
    processingStatus = "needs_review";
  } else {
    processingStatus = "ready_to_approve";
  }

  return {
    totalExtractedRecords: params.extractedResults.length,
    exactIdentityMatches,
    caseInsensitiveMatches,
    aliasMatches,
    suggestedMatches,
    manualConfirmedMatches,
    unmatchedPlayers,
    duplicateRecords,
    conflictingIdentities,
    missingDataRecords,
    detectedTeams: detectedTeamIds.size,
    blockingIssuesCount: params.blockingIssuesCount,
    warningsCount: params.warningsCount,
    processingStatus,
  };
}
