import assert from "node:assert/strict";
import { createInitialSeedState } from "@/lib/db/seed";
import {
  collectMatchValidationIssues,
  validateAttendanceRecords,
  validateSlotAllocations,
} from "@/lib/engine/validators";
import { reconcileMatchResults } from "@/lib/engine/reconciliation";
import {
  calculateOverallStandings,
  calculateTeamMatchResults,
} from "@/lib/engine/scoring";
import { normalizePlayerIgn, normalizeTeamName } from "@/lib/engine/normalize";
import {
  parseAttendanceFile,
  parseSlotAllocationFile,
} from "@/lib/extraction/spreadsheet-parser";

function run() {
  console.log("Running PointsTable engine tests...");

  // 1. Slot allocation validation tests
  const badSlots = validateSlotAllocations([
    {
      id: "s1",
      tournamentId: "t1",
      matchId: "m1",
      uploadId: null,
      allocationVersion: 1,
      slotNumber: 1,
      teamName: "Alpha",
      normalizedTeamName: normalizeTeamName("Alpha"),
      teamLogoUrl: null,
      groupLabel: "A",
      isManualOverride: false,
      validationFlags: [],
      updatedAt: "",
    },
    {
      id: "s2",
      tournamentId: "t1",
      matchId: "m1",
      uploadId: null,
      allocationVersion: 1,
      slotNumber: 1, // duplicate slot
      teamName: "Alpha", // duplicate team
      normalizedTeamName: normalizeTeamName("Alpha"),
      teamLogoUrl: null,
      groupLabel: "A",
      isManualOverride: false,
      validationFlags: [],
      updatedAt: "",
    },
    {
      id: "s3",
      tournamentId: "t1",
      matchId: "m1",
      uploadId: null,
      allocationVersion: 1,
      slotNumber: -5, // invalid slot
      teamName: "", // missing team
      normalizedTeamName: "",
      teamLogoUrl: null,
      groupLabel: "B",
      isManualOverride: false,
      validationFlags: [],
      updatedAt: "",
    },
  ]);

  assert.ok(
    badSlots[0].validationFlags.some((f) => f.code === "DUPLICATE_SLOT"),
    "Must detect duplicate slot ID"
  );
  assert.ok(
    badSlots[0].validationFlags.some((f) => f.code === "DUPLICATE_TEAM"),
    "Must detect duplicate team assignment"
  );
  assert.ok(
    badSlots[2].validationFlags.some((f) => f.code === "INVALID_SLOT"),
    "Must detect invalid slot number"
  );
  assert.ok(
    badSlots[2].validationFlags.some((f) => f.code === "MISSING_TEAM_NAME"),
    "Must detect missing team name"
  );
  console.log("  ✓ Slot allocation validation passed");

  // 2. Attendance validation tests (dynamic rosters + unknown/duplicate)
  const validSlots = validateSlotAllocations([
    {
      id: "vs1",
      tournamentId: "t1",
      matchId: "m1",
      uploadId: null,
      allocationVersion: 1,
      slotNumber: 1,
      teamName: "Nova",
      normalizedTeamName: "nova",
      teamLogoUrl: null,
      groupLabel: "A",
      isManualOverride: false,
      validationFlags: [],
      updatedAt: "",
    },
  ]);

  const att = validateAttendanceRecords(
    [
      {
        id: "a1",
        tournamentId: "t1",
        matchId: "m1",
        uploadId: null,
        slotAllocationId: null,
        slotNumber: 1,
        playerIgn: "PlayerOne",
        normalizedIgn: normalizePlayerIgn("PlayerOne"),
        externalPlayerId: null,
        isSubstitute: false,
        isManualOverride: false,
        validationFlags: [],
        updatedAt: "",
      },
      {
        id: "a2",
        tournamentId: "t1",
        matchId: "m1",
        uploadId: null,
        slotAllocationId: null,
        slotNumber: 1,
        playerIgn: "playerone", // duplicate normalized IGN
        normalizedIgn: normalizePlayerIgn("playerone"),
        externalPlayerId: null,
        isSubstitute: false,
        isManualOverride: false,
        validationFlags: [],
        updatedAt: "",
      },
      {
        id: "a3",
        tournamentId: "t1",
        matchId: "m1",
        uploadId: null,
        slotAllocationId: null,
        slotNumber: 99, // unknown slot
        playerIgn: "LostPlayer",
        normalizedIgn: normalizePlayerIgn("LostPlayer"),
        externalPlayerId: null,
        isSubstitute: false,
        isManualOverride: false,
        validationFlags: [],
        updatedAt: "",
      },
    ],
    validSlots,
    { minRosterSize: 1, maxRosterSize: 6 }
  );

  assert.ok(
    att[0].validationFlags.some((f) => f.code === "DUPLICATE_PLAYER_REGISTRATION"),
    "Must detect duplicate player registration"
  );
  assert.ok(
    att[2].validationFlags.some((f) => f.code === "UNKNOWN_SLOT"),
    "Must detect unknown slot ID"
  );
  console.log("  ✓ Attendance validation passed");

  // 3. Reconciliation tests on seeded Match 3
  const seed = createInitialSeedState();
  const m3 = seed.matches.find((m) => m.id === "match-ahc-3")!;
  const m3Slots = seed.slotAllocations.filter((s) => s.matchId === m3.id);
  const m3Att = seed.attendanceRecords.filter((a) => a.matchId === m3.id);
  const m3Ext = seed.extractedResults.filter((e) => e.matchId === m3.id);
  const m3Mappings = reconcileMatchResults({
    tournamentId: m3.tournamentId,
    matchId: m3.id,
    slotAllocations: m3Slots,
    attendanceRecords: m3Att,
    extractedResults: m3Ext,
    existingMappings: [],
    aliases: seed.aliases,
  });

  // Case-insensitive match auto-confirmed
  const ciExt = m3Ext.find((e) => e.ocrPlayerIgn === "nova_vex")!;
  const ciMap = m3Mappings.find((m) => m.extractedResultId === ciExt.id)!;
  assert.equal(ciMap.method, "case_insensitive");
  assert.equal(ciMap.status, "auto_confirmed");

  // Alias match auto-confirmed
  const aliasExt = m3Ext.find((e) => e.ocrPlayerIgn === "KRYPTON_OP")!;
  const aliasMap = m3Mappings.find((m) => m.extractedResultId === aliasExt.id)!;
  assert.equal(aliasMap.method, "alias");
  assert.equal(aliasMap.status, "auto_confirmed");

  // Fuzzy match MUST remain pending_review (never silently accepted!)
  const fuzzyExt = m3Ext.find((e) => e.ocrPlayerIgn === "PHZ_Shad0wZ")!;
  const fuzzyMap = m3Mappings.find((m) => m.extractedResultId === fuzzyExt.id)!;
  assert.equal(fuzzyMap.method, "fuzzy_suggested");
  assert.equal(fuzzyMap.status, "pending_review");

  // Duplicate OCR row MUST be flagged
  const dupMaps = m3Mappings.filter((m) => m.status === "duplicate");
  assert.equal(dupMaps.length, 2, "Both duplicate OBR_Vortex rows must be flagged");

  // Null vs 0 elimination check
  const zeroRow = m3Ext.find((e) => e.ocrPlayerIgn === "OBR_Riven")!;
  const nullRow = m3Ext.find((e) => e.ocrPlayerIgn === "SOL_Ares")!;
  assert.strictEqual(zeroRow.eliminations, 0);
  assert.strictEqual(nullRow.eliminations, null);

  const m3TeamResults = calculateTeamMatchResults({
    tournamentId: m3.tournamentId,
    matchId: m3.id,
    revisionNumber: 1,
    scoringRule: seed.tournaments[0].scoringRule,
    slotAllocations: m3Slots,
    attendanceRecords: m3Att,
    extractedResults: m3Ext,
    mappings: m3Mappings,
  });

  const { blockingIssues } = collectMatchValidationIssues({
    slotAllocations: m3Slots,
    attendanceRecords: m3Att,
    extractedResults: m3Ext,
    mappings: m3Mappings,
    teamResults: m3TeamResults,
  });
  assert.ok(
    blockingIssues.length >= 4,
    "Match 3 demo must block publication until fuzzy/unmatched/duplicate/null issues are resolved"
  );
  console.log("  ✓ Reconciliation & blocking issue checks passed");

  // 4. Overall standings aggregation across published Matches 1 & 2
  const standings = calculateOverallStandings({
    matches: seed.matches,
    teamResults: seed.teamResults,
    scoringRule: seed.tournaments[0].scoringRule,
  });
  assert.equal(standings.length, 8);
  assert.ok(standings[0].totalPoints >= standings[1].totalPoints);
  assert.equal(standings[0].matchesPlayed, 2);
  console.log(
    `  ✓ Overall standings passed (Leader: ${standings[0].teamName} — ${standings[0].totalPoints} pts)`
  );

  // 5. CSV deterministic parser tests
  const slotCsv = Buffer.from(
    "Slot ID,Official Team Name,Group\n1,Obsidian Reign,A\n2,Nova Pulse,A\n",
    "utf8"
  );
  const parsedSlots = parseSlotAllocationFile(slotCsv, "slots.csv", "text/csv");
  assert.equal(parsedSlots.rows.length, 2);
  assert.equal(parsedSlots.rows[0].teamName, "Obsidian Reign");

  const attCsv = Buffer.from(
    "Slot ID,Player IGN,Player ID,Substitute\n1,OBR_Vortex,PID-1,No\n2,NOVA_Taro,PID-2,Yes\n",
    "utf8"
  );
  const parsedAtt = parseAttendanceFile(attCsv, "attendance.csv", "text/csv");
  assert.equal(parsedAtt.rows.length, 2);
  assert.equal(parsedAtt.rows[1].isSubstitute, true);
  console.log("  ✓ CSV/XLSX deterministic parsers passed");

  console.log("ALL ENGINE TESTS PASSED!");
}

run();
