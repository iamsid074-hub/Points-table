import type {
  AttendanceRecord,
  ExtractedResult,
  PlayerMatchMapping,
  SlotAllocation,
  TeamMatchResult,
  Tournament,
  ValidationFlag,
} from "@/lib/types";
import { normalizePlayerIgn, normalizeTeamName } from "@/lib/engine/normalize";

export function validateSlotAllocations(
  slots: SlotAllocation[]
): SlotAllocation[] {
  const slotCounts = new Map<number, number>();
  const teamCounts = new Map<string, number>();

  for (const s of slots) {
    if (s.slotNumber !== null && Number.isInteger(s.slotNumber) && s.slotNumber > 0) {
      slotCounts.set(s.slotNumber, (slotCounts.get(s.slotNumber) ?? 0) + 1);
    }
    const normTeam = normalizeTeamName(s.teamName);
    if (normTeam) {
      teamCounts.set(normTeam, (teamCounts.get(normTeam) ?? 0) + 1);
    }
  }

  return slots.map((s) => {
    const flags: ValidationFlag[] = [];
    const normTeam = normalizeTeamName(s.teamName);

    if (s.slotNumber === null || !Number.isInteger(s.slotNumber) || s.slotNumber <= 0 || s.slotNumber > 100) {
      flags.push({
        code: "INVALID_SLOT",
        severity: "error",
        field: "slotNumber",
        message: `Invalid slot value (${String(s.slotNumber ?? "empty")}). Must be an integer 1–100.`,
      });
    } else if ((slotCounts.get(s.slotNumber) ?? 0) > 1) {
      flags.push({
        code: "DUPLICATE_SLOT",
        severity: "error",
        field: "slotNumber",
        message: `Duplicate slot ID #${s.slotNumber}. Each slot can only be assigned once.`,
      });
    }

    if (!normTeam) {
      flags.push({
        code: "MISSING_TEAM_NAME",
        severity: "error",
        field: "teamName",
        message: "Official team name is missing.",
      });
    } else if ((teamCounts.get(normTeam) ?? 0) > 1) {
      flags.push({
        code: "DUPLICATE_TEAM",
        severity: "error",
        field: "teamName",
        message: `Duplicate team assignment for "${s.teamName}".`,
      });
    }

    return {
      ...s,
      normalizedTeamName: normTeam,
      validationFlags: flags,
    };
  });
}

export function validateAttendanceRecords(
  records: AttendanceRecord[],
  slots: SlotAllocation[],
  tournament: Pick<Tournament, "minRosterSize" | "maxRosterSize">
): AttendanceRecord[] {
  const slotByNumber = new Map<number, SlotAllocation>();
  for (const s of slots) {
    if (s.slotNumber !== null && !slotByNumber.has(s.slotNumber)) {
      slotByNumber.set(s.slotNumber, s);
    }
  }

  const ignCounts = new Map<string, number>();
  const rosterCountsBySlot = new Map<number, number>();

  for (const r of records) {
    const norm = normalizePlayerIgn(r.playerIgn);
    if (norm) {
      ignCounts.set(norm, (ignCounts.get(norm) ?? 0) + 1);
    }
    if (r.slotNumber !== null && slotByNumber.has(r.slotNumber)) {
      rosterCountsBySlot.set(
        r.slotNumber,
        (rosterCountsBySlot.get(r.slotNumber) ?? 0) + 1
      );
    }
  }

  return records.map((r) => {
    const flags: ValidationFlag[] = [];
    const norm = normalizePlayerIgn(r.playerIgn);
    let slotAllocationId: string | null = null;

    if (!norm) {
      flags.push({
        code: "MISSING_PLAYER_IGN",
        severity: "error",
        field: "playerIgn",
        message: "Player in-game name is missing.",
      });
    } else if ((ignCounts.get(norm) ?? 0) > 1) {
      flags.push({
        code: "DUPLICATE_PLAYER_REGISTRATION",
        severity: "error",
        field: "playerIgn",
        message: `Duplicate registration detected for "${r.playerIgn}".`,
      });
    }

    if (r.slotNumber === null || !Number.isInteger(r.slotNumber) || r.slotNumber <= 0) {
      flags.push({
        code: "MISSING_SLOT_ID",
        severity: "error",
        field: "slotNumber",
        message: "Attendance record is missing a valid slot ID.",
      });
    } else {
      const matchedSlot = slotByNumber.get(r.slotNumber);
      if (!matchedSlot) {
        flags.push({
          code: "UNKNOWN_SLOT",
          severity: "error",
          field: "slotNumber",
          message: `Slot #${r.slotNumber} does not exist in Step 1 Slot Allocation.`,
        });
      } else {
        slotAllocationId = matchedSlot.id;
        const count = rosterCountsBySlot.get(r.slotNumber) ?? 0;
        if (count > tournament.maxRosterSize) {
          flags.push({
            code: "ROSTER_EXCEEDS_MAX",
            severity: "warning",
            field: "slotNumber",
            message: `Slot #${r.slotNumber} has ${count} players (max permitted: ${tournament.maxRosterSize}).`,
          });
        } else if (count < tournament.minRosterSize) {
          flags.push({
            code: "ROSTER_BELOW_MIN",
            severity: "warning",
            field: "slotNumber",
            message: `Slot #${r.slotNumber} has ${count} player(s) (min permitted: ${tournament.minRosterSize}).`,
          });
        }
      }
    }

    return {
      ...r,
      normalizedIgn: norm,
      slotAllocationId,
      validationFlags: flags,
    };
  });
}

export function collectMatchValidationIssues(params: {
  slotAllocations: SlotAllocation[];
  attendanceRecords: AttendanceRecord[];
  extractedResults: ExtractedResult[];
  mappings: PlayerMatchMapping[];
  teamResults: TeamMatchResult[];
}): { blockingIssues: ValidationFlag[]; warnings: ValidationFlag[] } {
  const blockingIssues: ValidationFlag[] = [];
  const warnings: ValidationFlag[] = [];

  for (const s of params.slotAllocations) {
    for (const f of s.validationFlags) {
      if (f.severity === "error") blockingIssues.push({ ...f, message: `Slot #${s.slotNumber ?? "?"}: ${f.message}` });
      if (f.severity === "warning") warnings.push({ ...f, message: `Slot #${s.slotNumber ?? "?"}: ${f.message}` });
    }
  }

  for (const a of params.attendanceRecords) {
    for (const f of a.validationFlags) {
      if (f.severity === "error") blockingIssues.push({ ...f, message: `Attendance (${a.playerIgn || "blank"}): ${f.message}` });
      if (f.severity === "warning") warnings.push({ ...f, message: `Attendance (${a.playerIgn || "blank"}): ${f.message}` });
    }
  }

  if (params.slotAllocations.length === 0) {
    blockingIssues.push({
      code: "NO_SLOTS",
      severity: "error",
      message: "No slot allocations uploaded for this match.",
    });
  }

  if (params.attendanceRecords.length === 0) {
    blockingIssues.push({
      code: "NO_ATTENDANCE",
      severity: "error",
      message: "No player attendance records linked for this match.",
    });
  }

  if (params.extractedResults.length === 0) {
    blockingIssues.push({
      code: "NO_RESULTS",
      severity: "error",
      message: "No extracted match result records found.",
    });
  }

  const extById = new Map(params.extractedResults.map((e) => [e.id, e]));

  for (const m of params.mappings) {
    const ext = extById.get(m.extractedResultId);
    const label = ext?.ocrPlayerIgn ?? `Row #${(ext?.sourceRowIndex ?? 0) + 1}`;

    if (m.status === "pending_review") {
      blockingIssues.push({
        code: "UNRESOLVED_PLAYER_MAPPING",
        severity: "error",
        message: `Unresolved identity match for OCR player "${label}". Confirm, reject, or manually map.`,
      });
    } else if (m.status === "duplicate") {
      blockingIssues.push({
        code: "DUPLICATE_RESULT_PLAYER",
        severity: "error",
        message: `Duplicate result record detected for "${label}". Reject the duplicate or resolve.`,
      });
    } else if (m.status === "conflict") {
      blockingIssues.push({
        code: "CONFLICTING_IDENTITY",
        severity: "error",
        message: `Conflicting identity mapping for "${label}".`,
      });
    } else if (m.status === "rejected") {
      warnings.push({
        code: "REJECTED_RESULT_ROW",
        severity: "warning",
        message: `OCR row "${label}" was rejected and excluded from team totals.`,
      });
    }

    if (m.status !== "rejected" && ext) {
      if (ext.isUnreadable || !ext.ocrPlayerIgn) {
        blockingIssues.push({
          code: "UNREADABLE_OCR_ROW",
          severity: "error",
          message: `Row #${ext.sourceRowIndex + 1} is unreadable or missing player IGN.`,
        });
      }
      if (ext.eliminations === null) {
        blockingIssues.push({
          code: "MISSING_ELIMINATIONS",
          severity: "error",
          message: `Eliminations value is missing (null, distinct from 0) for "${label}". Enter a verified value.`,
        });
      }
    }
  }

  // Duplicate team placement check (among teams with results)
  const placementCounts = new Map<number, string[]>();
  for (const tr of params.teamResults) {
    if (tr.placement !== null) {
      const list = placementCounts.get(tr.placement) ?? [];
      list.push(tr.teamName);
      placementCounts.set(tr.placement, list);
    } else if (tr.players.length > 0) {
      warnings.push({
        code: "MISSING_TEAM_PLACEMENT",
        severity: "warning",
        message: `Team "${tr.teamName}" has verified player stats but no squad placement assigned.`,
      });
    }
  }

  for (const [placement, teams] of placementCounts.entries()) {
    if (teams.length > 1) {
      blockingIssues.push({
        code: "DUPLICATE_PLACEMENT",
        severity: "error",
        message: `Placement #${placement} is assigned to multiple teams: ${teams.join(", ")}.`,
      });
    }
  }

  return { blockingIssues, warnings };
}
