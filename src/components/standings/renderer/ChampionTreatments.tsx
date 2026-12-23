"use client";

import { Crown, Crosshair, Trophy } from "lucide-react";
import type { StandingRow } from "@/lib/types";
import type { StandingsTemplateConfig } from "@/lib/templates/standings-templates";
import type { TournamentHighlights } from "@/lib/templates/composition-engine";
import { TeamBadge } from "@/components/standings/renderer/TeamBadge";
import { normalizeTeamName } from "@/lib/engine/normalize";

export function ChampionTreatments({
  template,
  rows,
  highlights,
  mode,
}: {
  template: StandingsTemplateConfig;
  rows: StandingRow[];
  highlights: TournamentHighlights;
  mode: "spotlight" | "podium";
}) {
  const { palette, assets } = template;
  if (rows.length === 0) return null;

  const getLogo = (row: StandingRow) =>
    assets.teamLogos[normalizeTeamName(row.teamName)] ?? row.teamLogoUrl;

  if (mode === "podium" && rows.length >= 3) {
    const podiumOrder = [rows[1], rows[0], rows[2]]; // 2nd, 1st, 3rd
    return (
      <div className="mb-5 grid grid-cols-3 gap-3 items-end">
        {podiumOrder.map((row) => {
          const isFirst = row.rank === 1;
          const badgeColor =
            row.rank === 1
              ? palette.rank1BadgeBg
              : row.rank === 2
              ? palette.rank2BadgeBg
              : palette.rank3BadgeBg;
          return (
            <div
              key={row.teamName}
              className={`rounded-2xl border p-3.5 text-center transition-all ${
                isFirst ? "py-5 shadow-xl" : "py-3.5"
              }`}
              style={{
                backgroundColor: isFirst ? palette.rank1Bg : palette.rowBg,
                color: isFirst ? palette.rank1Text : palette.textPrimary,
                borderColor: badgeColor,
              }}
            >
              <div className="flex items-center justify-center gap-1.5 mb-2">
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-black text-slate-900"
                  style={{ backgroundColor: badgeColor }}
                >
                  {row.rank}
                </span>
                {isFirst && <Trophy className="h-4 w-4 text-amber-500" />}
              </div>
              <div className="flex justify-center mb-2">
                <TeamBadge
                  teamName={row.teamName}
                  logoUrl={getLogo(row)}
                  size={isFirst ? 40 : 32}
                  borderColor={badgeColor}
                />
              </div>
              <div className="text-xs sm:text-sm font-black uppercase truncate">
                {row.teamName}
              </div>
              <div className="mt-1.5 flex items-center justify-center gap-3 text-[11px] font-mono opacity-85">
                <span>{row.totalKills} K</span>
                {row.chickenDinners > 0 && <span>{row.chickenDinners} W</span>}
              </div>
              <div
                className="mt-1.5 text-xl font-black font-mono"
                style={{
                  color: isFirst ? palette.rank1Text : palette.accentColor,
                }}
              >
                {row.totalPoints} <span className="text-[10px] font-bold">PTS</span>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // Champion spotlight card + data-backed highlights
  const champ = rows[0];
  return (
    <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[1.4fr_1fr]">
      <div
        className="flex items-center justify-between gap-4 rounded-2xl border px-5 py-4 shadow-lg"
        style={{
          backgroundColor: palette.rank1Bg,
          color: palette.rank1Text,
          borderColor: palette.rank1BadgeBg,
        }}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-black text-slate-900"
            style={{ backgroundColor: palette.rank1BadgeBg }}
          >
            <Trophy className="h-5 w-5" />
          </div>
          <TeamBadge
            teamName={champ.teamName}
            logoUrl={getLogo(champ)}
            size={42}
            borderColor={palette.rank1BadgeBg}
            bgColor="rgba(0,0,0,0.08)"
          />
          <div className="min-w-0">
            <div className="text-[10px] font-extrabold tracking-[0.2em] uppercase opacity-75">
              #1 CHAMPION LEADER
            </div>
            <div className="text-lg font-black uppercase truncate">
              {champ.teamName}
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-2xl font-black font-mono leading-none">
            {champ.totalPoints}
          </div>
          <div className="text-[10px] font-bold uppercase opacity-75 mt-0.5">
            {champ.totalKills} Kills · {champ.chickenDinners} W
          </div>
        </div>
      </div>

      {/* Data-driven highlight chips (only shown when > 0) */}
      <div className="grid grid-cols-2 gap-2.5">
        {highlights.highestFinishes && (
          <div
            className="rounded-2xl border px-3.5 py-2.5 flex flex-col justify-center"
            style={{
              backgroundColor: palette.rowBg,
              borderColor: palette.borderColor,
              color: palette.textPrimary,
            }}
          >
            <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider opacity-75">
              <Crosshair className="h-3 w-3" style={{ color: palette.accentColor }} />
              Most Finishes
            </div>
            <div className="text-xs font-extrabold uppercase truncate mt-1">
              {highlights.highestFinishes.teamName}
            </div>
            <div
              className="text-sm font-black font-mono"
              style={{ color: palette.accentColor }}
            >
              {highlights.highestFinishes.totalKills} Kills
            </div>
          </div>
        )}

        {highlights.mostWwcd && (
          <div
            className="rounded-2xl border px-3.5 py-2.5 flex flex-col justify-center"
            style={{
              backgroundColor: palette.rowBg,
              borderColor: palette.borderColor,
              color: palette.textPrimary,
            }}
          >
            <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider opacity-75">
              <Crown className="h-3 w-3 text-amber-400" />
              Most WWCD
            </div>
            <div className="text-xs font-extrabold uppercase truncate mt-1">
              {highlights.mostWwcd.teamName}
            </div>
            <div className="text-sm font-black font-mono text-amber-400">
              {highlights.mostWwcd.chickenDinners} Win(s)
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
