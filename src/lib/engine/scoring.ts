import { randomUUID } from "crypto";
import type {
  AttendanceRecord,
  ExtractedResult,
  Match,
  PlayerMatchMapping,
  PlayerMatchStat,
  ScoringRule,
  SlotAllocation,
  StandingMatchBreakdown,
  StandingRow,
  TeamMatchResult,
  ValidationFlag,
} from "@/lib/types";
import { normalizeTeamName } from "@/lib/engine/normalize";

export function getPlacementPoints(
  placement: number | null,
  rule: ScoringRule
): number {
  if (placement === null || placement <= 0) return 0;
  const val = rule.placementPoints[String(placement)];
  return typeof val === "number" && Number.isFinite(val) ? val : 0;
}

/**
 * Deterministic backend calculation of team-level match results.
 * Never trusts client-side totals.
 */
export function calculateTeamMatchResults(params: {
  tournamentId: string;
  matchId: string;
  revisionNumber: number;
  scoringRule: ScoringRule;
  slotAllocations: SlotAllocation[];
  attendanceRecords: AttendanceRecord[];
  extractedResults: ExtractedResult[];
  mappings: PlayerMatchMapping[];
  placementOverrides?: Record<string, number | null>;
}): TeamMatchResult[] {
  const extById = new Map(params.extractedResults.map((e) => [e.id, e]));
  const attById = new Map(params.attendanceRecords.map((a) => [a.id, a]));
  const attCountBySlot = new Map<string, number>();

  for (const att of params.attendanceRecords) {
    if (att.slotAllocationId) {
      attCountBySlot.set(
        att.slotAllocationId,
        (attCountBySlot.get(att.slotAllocationId) ?? 0) + 1
      );
    }
  }

  const playersBySlot = new Map<string, PlayerMatchStat[]>();
  const inferredPlacementBySlot = new Map<string, number[]>();

  for (const m of params.mappings) {
    if (m.status !== "auto_confirmed" && m.status !== "confirmed") continue;
    if (!m.slotAllocationId) continue;
    const ext = extById.get(m.extractedResultId);
    if (!ext) continue;

    const att = m.attendanceRecordId
      ? attById.get(m.attendanceRecordId)
      : undefined;

    const stat: PlayerMatchStat = {
      id: randomUUID(),
      tournamentId: params.tournamentId,
      matchId: params.matchId,
      revisionNumber: params.revisionNumber,
      slotAllocationId: m.slotAllocationId,
      attendanceRecordId: att?.id ?? null,
      extractedResultId: ext.id,
      playerIgn: att?.playerIgn ?? ext.ocrPlayerIgn ?? "Unknown",
      // Strict null vs 0 preservation
      eliminations: ext.eliminations,
      damage: ext.damage,
      assists: ext.assists,
      survivalSeconds: ext.survivalSeconds,
      wasOverridden: Boolean(ext.metadata?.manualOverride),
      overrideReason:
        typeof ext.metadata?.overrideReason === "string"
          ? ext.metadata.overrideReason
          : null,
    };

    const existingList = playersBySlot.get(m.slotAllocationId) ?? [];
    existingList.push(stat);
    playersBySlot.set(m.slotAllocationId, existingList);

    if (ext.squadPlacement !== null && ext.squadPlacement > 0) {
      const pList = inferredPlacementBySlot.get(m.slotAllocationId) ?? [];
      pList.push(ext.squadPlacement);
      inferredPlacementBySlot.set(m.slotAllocationId, pList);
    }
  }

  const teamResults: TeamMatchResult[] = params.slotAllocations.map((slot) => {
    const players = playersBySlot.get(slot.id) ?? [];
    const rosterCount = attCountBySlot.get(slot.id) ?? 0;
    const flags: ValidationFlag[] = [];

    // Placement resolution: explicit organizer override > modal extracted placement
    const hasOverride =
      params.placementOverrides &&
      Object.prototype.hasOwnProperty.call(params.placementOverrides, slot.id);

    let placement: number | null = null;
    if (hasOverride) {
      placement = params.placementOverrides?.[slot.id] ?? null;
    } else {
      const candidates = inferredPlacementBySlot.get(slot.id) ?? [];
      if (candidates.length > 0) {
        const freq = new Map<number, number>();
        for (const p of candidates) freq.set(p, (freq.get(p) ?? 0) + 1);
        const sorted = Array.from(freq.entries()).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
        placement = sorted[0][0];
        if (freq.size > 1) {
          flags.push({
            code: "CONFLICTING_EXTRACTED_PLACEMENT",
            severity: "warning",
            message: `Multiple squad placements (${Array.from(freq.keys()).join(", ")}) extracted for ${slot.teamName}. Using #${placement}.`,
          });
        }
      }
    }

    // Only sum verified numeric eliminations (null is flagged separately as blocking)
    let totalEliminations = 0;
    let missingElimCount = 0;
    for (const p of players) {
      if (p.eliminations === null) {
        missingElimCount += 1;
      } else {
        totalEliminations += p.eliminations;
      }
    }

    if (missingElimCount > 0) {
      flags.push({
        code: "PLAYER_MISSING_ELIMS",
        severity: "error",
        message: `${missingElimCount} player(s) missing verified elimination count.`,
      });
    }

    const placementPoints = getPlacementPoints(placement, params.scoringRule);
    const finishPoints = Number(
      (totalEliminations * params.scoringRule.pointsPerKill).toFixed(2)
    );
    const totalPoints = Number((placementPoints + finishPoints).toFixed(2));

    return {
      id: randomUUID(),
      tournamentId: params.tournamentId,
      matchId: params.matchId,
      revisionNumber: params.revisionNumber,
      slotAllocationId: slot.id,
      slotNumber: slot.slotNumber,
      teamName: slot.teamName,
      groupLabel: slot.groupLabel,
      placement,
      placementPoints,
      totalEliminations,
      finishPoints,
      totalPoints,
      rankPosition: null,
      isChickenDinner: placement === 1,
      rosterCount,
      players,
      validationFlags: flags,
    };
  });

  // Deterministic tiebreaker sort
  teamResults.sort((a, b) => {
    for (const key of params.scoringRule.tiebreakerOrder) {
      if (key === "total_points" && b.totalPoints !== a.totalPoints) {
        return b.totalPoints - a.totalPoints;
      }
      if (key === "chicken_dinners" && a.isChickenDinner !== b.isChickenDinner) {
        return a.isChickenDinner ? -1 : 1;
      }
      if (key === "placement_points" && b.placementPoints !== a.placementPoints) {
        return b.placementPoints - a.placementPoints;
      }
      if (key === "total_kills" && b.totalEliminations !== a.totalEliminations) {
        return b.totalEliminations - a.totalEliminations;
      }
      if (key === "best_placement") {
        const pa = a.placement ?? 999;
        const pb = b.placement ?? 999;
        if (pa !== pb) return pa - pb;
      }
    }
    return a.teamName.localeCompare(b.teamName);
  });

  return teamResults.map((row, idx) => ({
    ...row,
    rankPosition: idx + 1,
  }));
}

function aggregateStandingsSnapshot(params: {
  publishedMatches: Match[];
  teamResults: TeamMatchResult[];
  scoringRule: ScoringRule;
  logoByTeam?: Map<string, string>;
}): StandingRow[] {
  const publishedMap = new Map(
    params.publishedMatches.map((m) => [m.id, m])
  );

  const agg = new Map<
    string,
    {
      teamName: string;
      teamLogoUrl: string | null;
      groupLabel: string | null;
      matchIds: Set<string>;
      chickenDinners: number;
      placementPoints: number;
      totalKills: number;
      finishPoints: number;
      totalPoints: number;
      bestPlacement: number | null;
      placements: number[];
      matchScores: StandingMatchBreakdown[];
    }
  >();

  for (const tr of params.teamResults) {
    const match = publishedMap.get(tr.matchId);
    if (!match || tr.revisionNumber !== match.publishedRevision) continue;

    const key = normalizeTeamName(tr.teamName);
    const current = agg.get(key) ?? {
      teamName: tr.teamName,
      teamLogoUrl: params.logoByTeam?.get(key) ?? null,
      groupLabel: tr.groupLabel ?? null,
      matchIds: new Set<string>(),
      chickenDinners: 0,
      placementPoints: 0,
      totalKills: 0,
      finishPoints: 0,
      totalPoints: 0,
      bestPlacement: null,
      placements: [],
      matchScores: [],
    };

    current.matchIds.add(tr.matchId);
    if (!current.groupLabel && tr.groupLabel) current.groupLabel = tr.groupLabel;
    if (tr.isChickenDinner) current.chickenDinners += 1;
    current.placementPoints = Number((current.placementPoints + tr.placementPoints).toFixed(2));
    current.totalKills += tr.totalEliminations;
    current.finishPoints = Number((current.finishPoints + tr.finishPoints).toFixed(2));
    current.totalPoints = Number((current.totalPoints + tr.totalPoints).toFixed(2));
    if (tr.placement !== null) {
      current.placements.push(tr.placement);
      if (current.bestPlacement === null || tr.placement < current.bestPlacement) {
        current.bestPlacement = tr.placement;
      }
    }
    current.matchScores.push({
      matchId: tr.matchId,
      matchNumber: match.matchNumber,
      placement: tr.placement,
      kills: tr.totalEliminations,
      points: tr.totalPoints,
    });

    agg.set(key, current);
  }

  const rows: StandingRow[] = Array.from(agg.values()).map((a) => {
    const matchesPlayed = a.matchIds.size;
    const avgPlacement =
      a.placements.length > 0
        ? Number(
            (
              a.placements.reduce((sum, p) => sum + p, 0) / a.placements.length
            ).toFixed(1)
          )
        : null;
    a.matchScores.sort((x, y) => x.matchNumber - y.matchNumber);

    return {
      rank: 0,
      previousRank: null,
      rankDelta: null,
      isNewEntry: false,
      teamName: a.teamName,
      teamLogoUrl: a.teamLogoUrl,
      groupLabel: a.groupLabel,
      matchesPlayed,
      chickenDinners: a.chickenDinners,
      placementPoints: a.placementPoints,
      totalKills: a.totalKills,
      finishPoints: a.finishPoints,
      totalPoints: a.totalPoints,
      bestPlacement: a.bestPlacement,
      avgPlacement,
      avgFinishes:
        matchesPlayed > 0 ? Number((a.totalKills / matchesPlayed).toFixed(1)) : 0,
      avgPointsPerMatch:
        matchesPlayed > 0 ? Number((a.totalPoints / matchesPlayed).toFixed(2)) : 0,
      matchScores: a.matchScores,
    };
  });

  rows.sort((a, b) => {
    for (const key of params.scoringRule.tiebreakerOrder) {
      if (key === "total_points" && b.totalPoints !== a.totalPoints) {
        return b.totalPoints - a.totalPoints;
      }
      if (key === "chicken_dinners" && b.chickenDinners !== a.chickenDinners) {
        return b.chickenDinners - a.chickenDinners;
      }
      if (key === "placement_points" && b.placementPoints !== a.placementPoints) {
        return b.placementPoints - a.placementPoints;
      }
      if (key === "total_kills" && b.totalKills !== a.totalKills) {
        return b.totalKills - a.totalKills;
      }
      if (key === "best_placement") {
        const pa = a.bestPlacement ?? 999;
        const pb = b.bestPlacement ?? 999;
        if (pa !== pb) return pa - pb;
      }
    }
    return a.teamName.localeCompare(b.teamName);
  });

  return rows.map((row, idx) => ({ ...row, rank: idx + 1 }));
}

export function calculateOverallStandings(params: {
  matches: Match[];
  teamResults: TeamMatchResult[];
  scoringRule: ScoringRule;
  slotAllocations?: SlotAllocation[];
}): StandingRow[] {
  const logoByTeam = new Map<string, string>();
  for (const s of params.slotAllocations ?? []) {
    if (s.teamLogoUrl) {
      logoByTeam.set(normalizeTeamName(s.teamName), s.teamLogoUrl);
    }
  }

  const publishedMatches = params.matches
    .filter((m) => m.status === "published" && m.publishedRevision !== null)
    .sort((a, b) => a.matchNumber - b.matchNumber);

  const current = aggregateStandingsSnapshot({
    publishedMatches,
    teamResults: params.teamResults,
    scoringRule: params.scoringRule,
    logoByTeam,
  });

  if (publishedMatches.length <= 1) {
    return current;
  }

  const previous = aggregateStandingsSnapshot({
    publishedMatches: publishedMatches.slice(0, -1),
    teamResults: params.teamResults,
    scoringRule: params.scoringRule,
    logoByTeam,
  });

  const prevRankByTeam = new Map<string, number>();
  for (const row of previous) {
    prevRankByTeam.set(normalizeTeamName(row.teamName), row.rank);
  }

  return current.map((row) => {
    const prevRank = prevRankByTeam.get(normalizeTeamName(row.teamName)) ?? null;
    if (prevRank === null) {
      return { ...row, previousRank: null, rankDelta: null, isNewEntry: true };
    }
    return {
      ...row,
      previousRank: prevRank,
      rankDelta: prevRank - row.rank,
      isNewEntry: false,
    };
  });
}
