import { createHash } from "crypto";
import type {
  AttendanceRecord,
  DatabaseState,
  ExtractedResult,
  Match,
  MatchApproval,
  MatchRevision,
  PlayerAlias,
  ScoringRule,
  SlotAllocation,
  Tournament,
} from "@/lib/types";
import { normalizePlayerIgn, normalizeTeamName } from "@/lib/engine/normalize";
import {
  validateAttendanceRecords,
  validateSlotAllocations,
} from "@/lib/engine/validators";
import { reconcileMatchResults } from "@/lib/engine/reconciliation";
import { calculateTeamMatchResults } from "@/lib/engine/scoring";

export const DEMO_TOURNAMENT_ID = "tourn-ahc-s4";
export const DEMO_ORG_ID = "org-apex-esports";

const DEFAULT_SCORING_RULE: ScoringRule = {
  id: "rule-ahc-s4-std",
  tournamentId: DEMO_TOURNAMENT_ID,
  name: "Official Championship Scoring",
  pointsPerKill: 1,
  placementPoints: {
    "1": 10,
    "2": 6,
    "3": 5,
    "4": 4,
    "5": 3,
    "6": 2,
    "7": 1,
    "8": 1,
  },
  tiebreakerOrder: [
    "total_points",
    "chicken_dinners",
    "placement_points",
    "total_kills",
    "best_placement",
  ],
};

export interface DemoTeamBlueprint {
  slot: number;
  teamName: string;
  group: string;
  players: Array<{ ign: string; externalId: string; isSub?: boolean }>;
}

export const DEMO_TEAMS_MATCH_3: DemoTeamBlueprint[] = [
  {
    slot: 1,
    teamName: "Obsidian Reign",
    group: "A",
    players: [
      { ign: "OBR_Vortex", externalId: "PID-1011" },
      { ign: "OBR_Kairo", externalId: "PID-1012" },
      { ign: "OBR_Riven", externalId: "PID-1013" },
      { ign: "OBR_Sable", externalId: "PID-1014" },
    ],
  },
  {
    slot: 2,
    teamName: "Nova Pulse",
    group: "A",
    players: [
      { ign: "NOVA_Vex", externalId: "PID-1021" },
      { ign: "NOVA_Lynx", externalId: "PID-1022" },
      { ign: "NOVA_Echo", externalId: "PID-1023" },
      { ign: "NOVA_Taro", externalId: "PID-1024", isSub: true },
      { ign: "NOVA_Zen", externalId: "PID-1025" },
    ],
  },
  {
    slot: 3,
    teamName: "Valkyrie Syndicate",
    group: "A",
    players: [
      { ign: "VLK_Nyx", externalId: "PID-1031" },
      { ign: "VLK_Mira", externalId: "PID-1032" },
      { ign: "VLK_Zora", externalId: "PID-1033" },
    ],
  },
  {
    slot: 4,
    teamName: "Ironclad Gaming",
    group: "B",
    players: [
      { ign: "ICG_Titan", externalId: "PID-1041" },
      { ign: "ICG_Brute", externalId: "PID-1042" },
      { ign: "ICG_Haze", externalId: "PID-1043" },
      { ign: "ICG_Koda", externalId: "PID-1044" },
    ],
  },
  {
    slot: 5,
    teamName: "Krypton Esports",
    group: "B",
    players: [
      { ign: "KRYPTONx", externalId: "PID-1051" },
      { ign: "KRYP_Drax", externalId: "PID-1052" },
      { ign: "KRYP_Jett", externalId: "PID-1053" },
      { ign: "KRYP_Volt", externalId: "PID-1054" },
    ],
  },
  {
    slot: 6,
    teamName: "Phantom Zero",
    group: "B",
    players: [
      { ign: "PHZ_ShadowZ", externalId: "PID-1061" },
      { ign: "PHZ_Wraith", externalId: "PID-1062" },
    ],
  },
  {
    slot: 7,
    teamName: "Solaris Collective",
    group: "C",
    players: [
      { ign: "SOL_Ares", externalId: "PID-1071" },
      { ign: "SOL_Helios", externalId: "PID-1072" },
      { ign: "SOL_Cora", externalId: "PID-1073" },
      { ign: "SOL_Blaze", externalId: "PID-1074" },
    ],
  },
  {
    slot: 8,
    teamName: "Delta Drift",
    group: "C",
    players: [
      { ign: "DLT_Raze", externalId: "PID-1081" },
      { ign: "DLT_Onyx", externalId: "PID-1082" },
      { ign: "DLT_Flint", externalId: "PID-1083" },
      { ign: "DLT_Ash", externalId: "PID-1084" },
    ],
  },
];

function buildPublishedMatchSeed(params: {
  matchId: string;
  matchNumber: number;
  title: string;
  mapName: string;
  scheduledAt: string;
  publishedAt: string;
  results: Array<{
    slot: number;
    teamName: string;
    group: string;
    placement: number;
    players: Array<{ ign: string; elims: number; damage: number }>;
  }>;
}): {
  match: Match;
  slots: SlotAllocation[];
  attendance: AttendanceRecord[];
  extracted: ExtractedResult[];
  teamResults: ReturnType<typeof calculateTeamMatchResults>;
  approval: MatchApproval;
  revision: MatchRevision;
} {
  const now = params.publishedAt;
  const slotsRaw: SlotAllocation[] = params.results.map((r) => ({
    id: `${params.matchId}-slot-${r.slot}`,
    tournamentId: DEMO_TOURNAMENT_ID,
    matchId: params.matchId,
    uploadId: null,
    allocationVersion: 1,
    slotNumber: r.slot,
    teamName: r.teamName,
    normalizedTeamName: normalizeTeamName(r.teamName),
    teamLogoUrl: null,
    groupLabel: r.group,
    isManualOverride: false,
    validationFlags: [],
    updatedAt: now,
  }));
  const slots = validateSlotAllocations(slotsRaw);

  const attRaw: AttendanceRecord[] = [];
  const extracted: ExtractedResult[] = [];
  let rowIdx = 0;

  for (const r of params.results) {
    const slotId = `${params.matchId}-slot-${r.slot}`;
    for (const p of r.players) {
      attRaw.push({
        id: `${params.matchId}-att-${rowIdx}`,
        tournamentId: DEMO_TOURNAMENT_ID,
        matchId: params.matchId,
        uploadId: null,
        slotAllocationId: slotId,
        slotNumber: r.slot,
        playerIgn: p.ign,
        normalizedIgn: normalizePlayerIgn(p.ign),
        externalPlayerId: `PID-${params.matchNumber}${rowIdx}`,
        isSubstitute: false,
        isManualOverride: false,
        validationFlags: [],
        updatedAt: now,
      });

      extracted.push({
        id: `${params.matchId}-ext-${rowIdx}`,
        tournamentId: DEMO_TOURNAMENT_ID,
        matchId: params.matchId,
        uploadId: null,
        sourceRowIndex: rowIdx,
        ocrPlayerIgn: p.ign,
        normalizedOcrIgn: normalizePlayerIgn(p.ign),
        eliminations: p.elims,
        squadPlacement: r.placement,
        damage: p.damage,
        assists: null,
        survivalSeconds: null,
        confidence: 0.99,
        rawText: `${p.ign} | ${p.elims} kills | #${r.placement}`,
        metadata: { source: "seed_verified", map: params.mapName },
        isUnreadable: false,
        createdAt: now,
      });
      rowIdx += 1;
    }
  }

  const attendance = validateAttendanceRecords(attRaw, slots, {
    minRosterSize: 1,
    maxRosterSize: 6,
  });

  const mappings = reconcileMatchResults({
    tournamentId: DEMO_TOURNAMENT_ID,
    matchId: params.matchId,
    slotAllocations: slots,
    attendanceRecords: attendance,
    extractedResults: extracted,
    existingMappings: [],
    aliases: [],
  });

  const teamResults = calculateTeamMatchResults({
    tournamentId: DEMO_TOURNAMENT_ID,
    matchId: params.matchId,
    revisionNumber: 1,
    scoringRule: DEFAULT_SCORING_RULE,
    slotAllocations: slots,
    attendanceRecords: attendance,
    extractedResults: extracted,
    mappings,
  });

  const checksum = createHash("sha256")
    .update(JSON.stringify(teamResults))
    .digest("hex");

  const match: Match = {
    id: params.matchId,
    tournamentId: DEMO_TOURNAMENT_ID,
    matchNumber: params.matchNumber,
    title: params.title,
    mapName: params.mapName,
    scheduledAt: params.scheduledAt,
    status: "published",
    allocationVersion: 1,
    currentStep: 5,
    publishedRevision: 1,
    publishedAt: params.publishedAt,
    createdAt: params.scheduledAt,
    updatedAt: params.publishedAt,
  };

  const approval: MatchApproval = {
    id: `${params.matchId}-approval-1`,
    tournamentId: DEMO_TOURNAMENT_ID,
    matchId: params.matchId,
    revisionNumber: 1,
    approvedBy: "org-admin-demo",
    approvedByName: "Arjun Mehta (Lead Referee)",
    approvalNote: "Verified against official lobby screenshots.",
    blockingIssuesCount: 0,
    warningsCount: 0,
    scoringRuleSnapshot: DEFAULT_SCORING_RULE,
    checksumSha256: checksum,
    approvedAt: params.publishedAt,
  };

  const revision: MatchRevision = {
    id: `${params.matchId}-rev-1`,
    tournamentId: DEMO_TOURNAMENT_ID,
    matchId: params.matchId,
    revisionNumber: 1,
    action: "PUBLISH_MATCH",
    summary: `Published verified results for ${params.title} (Revision #1).`,
    actorName: "Arjun Mehta (Lead Referee)",
    payloadSnapshot: { teamCount: teamResults.length, checksum },
    isImmutable: true,
    createdAt: params.publishedAt,
  };

  return { match, slots, attendance, extracted, teamResults, approval, revision };
}

export function createInitialSeedState(): DatabaseState {
  const tournament: Tournament = {
    id: DEMO_TOURNAMENT_ID,
    organizationId: DEMO_ORG_ID,
    slug: "apex-horizon-s4",
    name: "Apex Horizon Championship — S4 Finals",
    gameTitle: "Battle Royale Squads",
    region: "APAC",
    seasonLabel: "Season 4 · Grand Finals",
    minRosterSize: 1,
    maxRosterSize: 6,
    isPublic: true,
    scoringRule: DEFAULT_SCORING_RULE,
    createdAt: "2026-12-10T10:00:00.000Z",
  };

  const m1: Match = {
    id: "match-1",
    tournamentId: DEMO_TOURNAMENT_ID,
    matchNumber: 1,
    title: "Match 1",
    mapName: "Erangel",
    scheduledAt: new Date().toISOString(),
    status: "draft",
    allocationVersion: 1,
    currentStep: 1,
    publishedRevision: null,
    publishedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return {
    tournaments: [tournament],
    matches: [m1],
    uploads: [],
    slotAllocations: [],
    attendanceRecords: [],
    extractedResults: [],
    mappings: [],
    playerStats: [],
    teamResults: [],
    approvals: [],
    revisions: [],
    aliases: [],
    teamPlacementOverrides: {},
  };
}
