import fs from "fs";
import path from "path";
import * as XLSX from "xlsx";
import { DEMO_TEAMS_MATCH_3 } from "../src/lib/db/seed";

const outDir = path.resolve(process.cwd(), "samples");
fs.mkdirSync(outDir, { recursive: true });

// 1. Slot Allocation CSV & XLSX
const slotRows = DEMO_TEAMS_MATCH_3.map((t) => ({
  "Slot ID": t.slot,
  "Official Team Name": t.teamName,
  Group: t.group,
  "Team Logo": "",
}));

const slotSheet = XLSX.utils.json_to_sheet(slotRows);
const slotWb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(slotWb, slotSheet, "SlotAllocation");
XLSX.writeFile(slotWb, path.join(outDir, "sample-slot-allocation.xlsx"));
fs.writeFileSync(
  path.join(outDir, "sample-slot-allocation.csv"),
  XLSX.utils.sheet_to_csv(slotSheet),
  "utf8"
);

// 2. Player Attendance CSV & XLSX (dynamic roster sizes: 2, 3, 4, 5 players)
const attendanceRows = DEMO_TEAMS_MATCH_3.flatMap((t) =>
  t.players.map((p) => ({
    "Slot ID": t.slot,
    "Player IGN": p.ign,
    "Player ID": p.externalId,
    Substitute: p.isSub ? "Yes" : "No",
  }))
);

const attSheet = XLSX.utils.json_to_sheet(attendanceRows);
const attWb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(attWb, attSheet, "Attendance");
XLSX.writeFile(attWb, path.join(outDir, "sample-attendance.xlsx"));
fs.writeFileSync(
  path.join(outDir, "sample-attendance.csv"),
  XLSX.utils.sheet_to_csv(attSheet),
  "utf8"
);

console.log(`Generated sample files in ${outDir}:`);
for (const file of fs.readdirSync(outDir)) {
  console.log(" -", file);
}
