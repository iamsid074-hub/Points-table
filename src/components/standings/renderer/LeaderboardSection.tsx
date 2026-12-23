"use client";

import { ArrowDown, ArrowUp, Crown, Minus } from "lucide-react";
import type { StandingRow } from "@/lib/types";
import type { StandingsTemplateConfig } from "@/lib/templates/standings-templates";
import type { ResolvedComposition } from "@/lib/templates/composition-engine";
import { TeamBadge } from "@/components/standings/renderer/TeamBadge";
import { normalizeTeamName } from "@/lib/engine/normalize";

function RankMovementChip({ row }: { row: StandingRow }) {
  if (row.isNewEntry) {
    return (
      <span className="rounded bg-blue-500/20 px-1 py-0.5 text-[8px] font-black uppercase text-blue-400">
        NEW
      </span>
    );
  }
  if (row.rankDelta === null) return null;
  if (row.rankDelta > 0) {
    return (
      <span className="inline-flex items-center text-[9px] font-bold text-emerald-500">
        <ArrowUp className="h-2.5 w-2.5" />
        {row.rankDelta}
      </span>
    );
  }
  if (row.rankDelta < 0) {
    return (
      <span className="inline-flex items-center text-[9px] font-bold text-red-400">
        <ArrowDown className="h-2.5 w-2.5" />
        {Math.abs(row.rankDelta)}
      </span>
    );
  }
  return <Minus className="h-2.5 w-2.5 opacity-40" />;
}

export function LeaderboardSection({
  template,
  rows,
  composition,
}: {
  template: StandingsTemplateConfig;
  rows: StandingRow[];
  composition: ResolvedComposition;
}) {
  const { palette, columns, assets, layout } = template;

  const getLogo = (row: StandingRow) =>
    assets.teamLogos[normalizeTeamName(row.teamName)] ?? row.teamLogoUrl;

  if (rows.length === 0) {
    return (
      <div
        className="rounded-2xl border border-dashed py-14 text-center text-sm"
        style={{
          borderColor: palette.borderColor,
          color: palette.textMuted,
          backgroundColor: "rgba(9,11,18,0.28)",
        }}
      >
        No published matches yet. Approve & publish a match in the Result Processor to populate standings.
      </div>
    );
  }

  // Split 20-team 2-column composition (inspired by Summer Cup S1)
  if (composition === "split_20_teams") {
    const mid = Math.ceil(rows.length / 2);
    const leftRows = rows.slice(0, mid);
    const rightRows = rows.slice(mid);

    const renderHalfTable = (subset: StandingRow[]) => (
      <div
        className="rounded-xl border overflow-hidden"
        style={{
          borderColor: palette.borderColor,
          backgroundColor: "rgba(9, 11, 18, 0.45)",
        }}
      >
        <div
          className="grid grid-cols-[40px_1fr_44px_48px_54px] items-center px-2 py-2 text-[10px] font-black uppercase tracking-wider"
          style={{ backgroundColor: palette.headerBg, color: palette.headerText }}
        >
          <div className="text-center">#</div>
          <div className="pl-2">TEAM</div>
          <div className="text-center">POS</div>
          <div className="text-center">FIN</div>
          <div className="text-center">TOTAL</div>
        </div>
        <div className="divide-y" style={{ borderColor: palette.borderColor }}>
          {subset.map((row, idx) => {
            const isFirst = row.rank === 1 && template.championTreatment === "gold-row";
            const rankBg =
              row.rank === 1
                ? palette.rank1BadgeBg
                : row.rank === 2
                ? palette.rank2BadgeBg
                : row.rank === 3
                ? palette.rank3BadgeBg
                : palette.headerBg;

            return (
              <div
                key={row.teamName}
                className="grid grid-cols-[40px_1fr_44px_48px_54px] items-center text-xs"
                style={{
                  backgroundColor: isFirst
                    ? palette.rank1Bg
                    : idx % 2 === 0
                    ? palette.rowBg
                    : palette.rowAltBg,
                  color: isFirst ? palette.rank1Text : palette.textPrimary,
                  borderColor: palette.borderColor,
                }}
              >
                <div
                  className="flex h-10 items-center justify-center font-black"
                  style={{ backgroundColor: rankBg, color: "#111827" }}
                >
                  {row.rank}
                </div>
                <div className="flex items-center gap-2 px-2.5 min-w-0">
                  <TeamBadge
                    teamName={row.teamName}
                    logoUrl={getLogo(row)}
                    size={24}
                    borderColor={palette.borderColor}
                  />
                  <span className="font-extrabold uppercase truncate text-[11px]">
                    {row.teamName}
                  </span>
                </div>
                <div className="text-center font-mono font-bold">
                  {row.placementPoints}
                </div>
                <div className="text-center font-mono font-bold">
                  {row.totalKills}
                </div>
                <div
                  className="flex h-10 items-center justify-center font-mono font-black text-sm"
                  style={{
                    backgroundColor: palette.totalColBg,
                    color: isFirst ? palette.rank1Text : palette.totalColText,
                  }}
                >
                  {row.totalPoints}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );

    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {renderHalfTable(leftRows)}
        {rightRows.length > 0 && renderHalfTable(rightRows)}
      </div>
    );
  }

  // Match-by-match detailed leaderboard
  if (composition === "match_by_match") {
    const matchNumbers = Array.from(
      new Set(rows.flatMap((r) => r.matchScores.map((ms) => ms.matchNumber)))
    ).sort((a, b) => a - b);

    return (
      <div
        className="rounded-2xl border overflow-hidden"
        style={{
          borderColor: palette.borderColor,
          backgroundColor: "rgba(9, 11, 18, 0.35)",
        }}
      >
        <div
          className="flex items-center px-3 py-2.5 text-[10px] font-black uppercase tracking-wider"
          style={{ backgroundColor: palette.headerBg, color: palette.headerText }}
        >
          <div className="w-11 text-center">#</div>
          <div className="flex-1 pl-2">TEAM</div>
          {matchNumbers.slice(0, 5).map((mn) => (
            <div key={mn} className="w-14 text-center">
              M{mn}
            </div>
          ))}
          <div className="w-16 text-center">KILLS</div>
          <div className="w-20 text-center">TOTAL</div>
        </div>
        <div className="divide-y" style={{ borderColor: palette.borderColor }}>
          {rows.map((row, idx) => {
            const isFirst = row.rank === 1 && template.championTreatment === "gold-row";
            return (
              <div
                key={row.teamName}
                className="flex items-center px-3 py-2 text-xs"
                style={{
                  backgroundColor: isFirst
                    ? palette.rank1Bg
                    : idx % 2 === 0
                    ? palette.rowBg
                    : palette.rowAltBg,
                  color: isFirst ? palette.rank1Text : palette.textPrimary,
                }}
              >
                <div className="w-11 text-center font-black">{row.rank}</div>
                <div className="flex-1 flex items-center gap-2 pl-2 min-w-0">
                  <TeamBadge
                    teamName={row.teamName}
                    logoUrl={getLogo(row)}
                    size={24}
                    borderColor={palette.borderColor}
                  />
                  <span className="font-extrabold uppercase truncate">
                    {row.teamName}
                  </span>
                </div>
                {matchNumbers.slice(0, 5).map((mn) => {
                  const m = row.matchScores.find((ms) => ms.matchNumber === mn);
                  return (
                    <div key={mn} className="w-14 text-center font-mono text-[11px]">
                      {m ? m.points : "—"}
                    </div>
                  );
                })}
                <div className="w-16 text-center font-mono font-bold">
                  {row.totalKills}
                </div>
                <div
                  className="w-20 text-center font-mono font-black text-sm"
                  style={{ color: isFirst ? palette.rank1Text : palette.totalColText }}
                >
                  {row.totalPoints}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Standard / Compact / Stats-Rich / Mobile-Vertical Table
  const skewClass = layout.skewRows ? "-skew-x-3" : "";
  const unskewClass = layout.skewRows ? "skew-x-3" : "";

  const activeCols: Array<{ key: string; label: string; width: string }> = [];
  if (columns.mp) activeCols.push({ key: "mp", label: "MP", width: "44px" });
  if (columns.wwcd) activeCols.push({ key: "wwcd", label: "WWCD", width: "62px" });
  if (columns.placePts) activeCols.push({ key: "place", label: "POS. PTS", width: "74px" });
  if (columns.finishes) activeCols.push({ key: "kills", label: "FIN. PTS", width: "74px" });
  if (columns.avgPlace) activeCols.push({ key: "avgP", label: "AVG P", width: "60px" });
  if (columns.avgFinishes) activeCols.push({ key: "avgK", label: "AVG K", width: "60px" });
  if (columns.total) activeCols.push({ key: "total", label: "TOTAL", width: "78px" });

  const gridTemplate = `52px 1fr ${activeCols.map((c) => c.width).join(" ")}`;

  return (
    <div
      className="rounded-2xl border p-2.5 backdrop-blur-sm"
      style={{
        backgroundColor: "rgba(9, 11, 18, 0.25)",
        borderColor: palette.borderColor,
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: gridTemplate,
          backgroundColor: palette.headerBg,
          color: palette.headerText,
        }}
        className={`items-center rounded-lg px-2 py-2.5 text-[10px] font-black tracking-wider ${
          template.typography.uppercaseHeaders ? "uppercase" : ""
        }`}
      >
        <div className="text-center">RANK</div>
        <div className="pl-2">TEAM</div>
        {activeCols.map((c) => (
          <div key={c.key} className="text-center">
            {c.label}
          </div>
        ))}
      </div>

      <div className="mt-1.5 space-y-1">
        {rows.map((row, idx) => {
          const isFirst = row.rank === 1 && template.championTreatment === "gold-row";
          const rankBg =
            row.rank === 1
              ? palette.rank1BadgeBg
              : row.rank === 2
              ? palette.rank2BadgeBg
              : row.rank === 3
              ? palette.rank3BadgeBg
              : "transparent";

          return (
            <div
              key={row.teamName}
              style={{
                display: "grid",
                gridTemplateColumns: gridTemplate,
                backgroundColor: isFirst
                  ? palette.rank1Bg
                  : idx % 2 === 0
                  ? palette.rowBg
                  : palette.rowAltBg,
                color: isFirst ? palette.rank1Text : palette.textPrimary,
                borderColor: isFirst ? palette.rank1BadgeBg : palette.borderColor,
              }}
              className={`items-center rounded-lg border overflow-hidden ${skewClass}`}
            >
              {/* Rank + delta */}
              <div
                className="flex h-10 items-center justify-center gap-1 font-black text-sm"
                style={{
                  backgroundColor: rankBg,
                  color:
                    row.rank <= 3
                      ? "#111827"
                      : isFirst
                      ? palette.rank1Text
                      : palette.textPrimary,
                }}
              >
                <span className={unskewClass}>{row.rank}</span>
                {columns.rankDelta && (
                  <span className={unskewClass}>
                    <RankMovementChip row={row} />
                  </span>
                )}
              </div>

              {/* Team Logo + Name */}
              <div className={`flex items-center gap-2.5 px-2.5 min-w-0 ${unskewClass}`}>
                <TeamBadge
                  teamName={row.teamName}
                  logoUrl={getLogo(row)}
                  size={26}
                  borderColor={palette.borderColor}
                />
                <span className="font-extrabold tracking-wide text-xs uppercase truncate">
                  {row.teamName}
                </span>
              </div>

              {activeCols.map((c) => {
                if (c.key === "mp") {
                  return (
                    <div key={c.key} className={`text-center font-mono font-bold text-xs ${unskewClass}`}>
                      {row.matchesPlayed}
                    </div>
                  );
                }
                if (c.key === "wwcd") {
                  return (
                    <div key={c.key} className={`flex items-center justify-center gap-1 font-mono font-bold text-xs ${unskewClass}`}>
                      {row.chickenDinners > 0 && (
                        <Crown className="h-3.5 w-3.5 text-amber-500 fill-amber-400 shrink-0" />
                      )}
                      <span>{row.chickenDinners > 0 ? `×${row.chickenDinners}` : "0"}</span>
                    </div>
                  );
                }
                if (c.key === "place") {
                  return (
                    <div key={c.key} className={`text-center font-mono font-bold text-xs ${unskewClass}`}>
                      {row.placementPoints}
                    </div>
                  );
                }
                if (c.key === "kills") {
                  return (
                    <div key={c.key} className={`text-center font-mono font-bold text-xs ${unskewClass}`}>
                      {row.totalKills}
                    </div>
                  );
                }
                if (c.key === "avgP") {
                  return (
                    <div key={c.key} className={`text-center font-mono text-xs ${unskewClass}`}>
                      {row.avgPlacement ?? "—"}
                    </div>
                  );
                }
                if (c.key === "avgK") {
                  return (
                    <div key={c.key} className={`text-center font-mono text-xs ${unskewClass}`}>
                      {row.avgFinishes}
                    </div>
                  );
                }
                return (
                  <div
                    key={c.key}
                    className="flex h-10 items-center justify-center font-mono font-black text-base"
                    style={{
                      backgroundColor: isFirst ? "rgba(0,0,0,0.08)" : palette.totalColBg,
                      color: isFirst ? palette.rank1Text : palette.totalColText,
                    }}
                  >
                    <span className={unskewClass}>{row.totalPoints}</span>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
