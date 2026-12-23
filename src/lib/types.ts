export type UploadKind =
  | "slot_allocation"
  | "attendance"
  | "match_result_screenshot";

export type ExtractionStatus =
  | "pending"
  | "extracted"
  | "partial"
  | "needs_provider"
  | "manual_review_required"
  | "failed";

export type MatchStatus =
  | "draft"
  | "processing"
  | "review"
  | "approved"
  | "published";

export type MappingMethod =
  | "exact"
  | "case_insensitive"
  | "alias"
  | "fuzzy_suggested"
  | "manual"
  | "unmatched";

export type MappingStatus =
  | "auto_confirmed"
  | "pending_review"
  | "confirmed"
  | "rejected"
  | "duplicate"
  | "conflict";

export type ValidationSeverity = "error" | "warning" | "info";

export interface ValidationFlag {
  code: string;
  severity: ValidationSeverity;
  message: string;
  field?: string;
}

export interface ScoringRule {
  id: string;
  tournamentId: string;
  name: string;
  pointsPerKill: number;
  placementPoints: Record<string, number>;
  tiebreakerOrder: Array<
    | "total_points"
    | "chicken_dinners"
    | "placement_points"
    | "total_kills"
    | "best_placement"
  >;
}

export interface Tournament {
  id: string;
  organizationId: string;
  slug: string;
  name: string;
  gameTitle: string;
  region: string;
  seasonLabel: string;
  minRosterSize: number;
  maxRosterSize: number;
  isPublic: boolean;
  scoringRule: ScoringRule;
  createdAt: string;
}

export interface Match {
  id: string;
  tournamentId: string;
  matchNumber: number;
  title: string;
  mapName: string;
  scheduledAt: string;
  status: MatchStatus;
  allocationVersion: number;
  currentStep: 1 | 2 | 3 | 4 | 5;
  publishedRevision: number | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MatchUpload {
  id: string;
  tournamentId: string;
  matchId: string;
  kind: UploadKind;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  sha256Hash: string;
  storagePath: string;
  extractionStatus: ExtractionStatus;
  extractionProvider: string;
  extractionNotes: string | null;
  rawExtraction: unknown;
  uploadedBy: string;
  createdAt: string;
}

export interface SlotAllocation {
  id: string;
  tournamentId: string;
  matchId: string;
  uploadId: string | null;
  allocationVersion: number;
  slotNumber: number | null;
  teamName: string;
  normalizedTeamName: string;
  teamLogoUrl: string | null;
  groupLabel: string | null;
  isManualOverride: boolean;
  validationFlags: ValidationFlag[];
  updatedAt: string;
}

export interface AttendanceRecord {
  id: string;
  tournamentId: string;
  matchId: string;
  uploadId: string | null;
  slotAllocationId: string | null;
  slotNumber: number | null;
  playerIgn: string;
  normalizedIgn: string;
  externalPlayerId: string | null;
  isSubstitute: boolean;
  isManualOverride: boolean;
  validationFlags: ValidationFlag[];
  updatedAt: string;
}

export interface ExtractedResult {
  id: string;
  tournamentId: string;
  matchId: string;
  uploadId: string | null;
  sourceRowIndex: number;
  ocrPlayerIgn: string | null;
  normalizedOcrIgn: string | null;
  /** Strictly preserves null (missing/unreadable) distinct from 0 */
  eliminations: number | null;
  squadPlacement: number | null;
  damage: number | null;
  assists: number | null;
  survivalSeconds: number | null;
  confidence: number | null;
  rawText: string | null;
  metadata: Record<string, string | number | boolean | null>;
  isUnreadable: boolean;
  createdAt: string;
}

export interface MappingCandidate {
  attendanceRecordId: string;
  playerIgn: string;
  slotNumber: number | null;
  teamName: string;
  similarityScore: number;
  reason: "exact" | "case_insensitive" | "alias" | "fuzzy";
}

export interface PlayerMatchMapping {
  id: string;
  tournamentId: string;
  matchId: string;
  extractedResultId: string;
  attendanceRecordId: string | null;
  slotAllocationId: string | null;
  method: MappingMethod;
  status: MappingStatus;
  similarityScore: number | null;
  candidates: MappingCandidate[];
  resolutionNote: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  updatedAt: string;
}

export interface PlayerMatchStat {
  id: string;
  tournamentId: string;
  matchId: string;
  revisionNumber: number;
  slotAllocationId: string;
  attendanceRecordId: string | null;
  extractedResultId: string | null;
  playerIgn: string;
  eliminations: number | null;
  damage: number | null;
  assists: number | null;
  survivalSeconds: number | null;
  wasOverridden: boolean;
  overrideReason: string | null;
}

export interface TeamMatchResult {
  id: string;
  tournamentId: string;
  matchId: string;
  revisionNumber: number;
  slotAllocationId: string;
  slotNumber: number | null;
  teamName: string;
  groupLabel: string | null;
  placement: number | null;
  placementPoints: number;
  totalEliminations: number;
  finishPoints: number;
  totalPoints: number;
  rankPosition: number | null;
  isChickenDinner: boolean;
  rosterCount: number;
  players: PlayerMatchStat[];
  validationFlags: ValidationFlag[];
}

export interface MatchApproval {
  id: string;
  tournamentId: string;
  matchId: string;
  revisionNumber: number;
  approvedBy: string;
  approvedByName: string;
  approvalNote: string | null;
  blockingIssuesCount: number;
  warningsCount: number;
  scoringRuleSnapshot: ScoringRule;
  checksumSha256: string;
  approvedAt: string;
}

export interface MatchRevision {
  id: string;
  tournamentId: string;
  matchId: string;
  revisionNumber: number;
  action: string;
  summary: string;
  actorName: string;
  payloadSnapshot: unknown;
  isImmutable: boolean;
  createdAt: string;
}

export interface PlayerAlias {
  id: string;
  tournamentId: string;
  canonicalIgn: string;
  aliasIgn: string;
  normalizedAlias: string;
}

export interface ReconciliationSummary {
  totalExtractedRecords: number;
  exactIdentityMatches: number;
  caseInsensitiveMatches: number;
  aliasMatches: number;
  suggestedMatches: number;
  manualConfirmedMatches: number;
  unmatchedPlayers: number;
  duplicateRecords: number;
  conflictingIdentities: number;
  missingDataRecords: number;
  detectedTeams: number;
  blockingIssuesCount: number;
  warningsCount: number;
  processingStatus: "idle" | "needs_review" | "ready_to_approve" | "published";
}

export interface StandingMatchBreakdown {
  matchId: string;
  matchNumber: number;
  placement: number | null;
  kills: number;
  points: number;
}

export interface StandingRow {
  rank: number;
  previousRank: number | null;
  rankDelta: number | null;
  isNewEntry: boolean;
  teamName: string;
  teamLogoUrl: string | null;
  groupLabel: string | null;
  matchesPlayed: number;
  chickenDinners: number;
  placementPoints: number;
  totalKills: number;
  finishPoints: number;
  totalPoints: number;
  bestPlacement: number | null;
  avgPlacement: number | null;
  avgFinishes: number;
  avgPointsPerMatch: number;
  matchScores: StandingMatchBreakdown[];
}

export interface MatchWorkspacePayload {
  tournament: Tournament;
  match: Match;
  uploads: MatchUpload[];
  slotAllocations: SlotAllocation[];
  attendanceRecords: AttendanceRecord[];
  extractedResults: ExtractedResult[];
  mappings: PlayerMatchMapping[];
  teamResults: TeamMatchResult[];
  approvals: MatchApproval[];
  revisions: MatchRevision[];
  aliases: PlayerAlias[];
  summary: ReconciliationSummary;
  blockingIssues: ValidationFlag[];
  warnings: ValidationFlag[];
  ocrProviderConfigured: boolean;
  ocrProviderName: string | null;
}

export interface DatabaseState {
  tournaments: Tournament[];
  matches: Match[];
  uploads: MatchUpload[];
  slotAllocations: SlotAllocation[];
  attendanceRecords: AttendanceRecord[];
  extractedResults: ExtractedResult[];
  mappings: PlayerMatchMapping[];
  playerStats: PlayerMatchStat[];
  teamResults: TeamMatchResult[];
  approvals: MatchApproval[];
  revisions: MatchRevision[];
  aliases: PlayerAlias[];
  teamPlacementOverrides: Record<string, Record<string, number | null>>;
}
