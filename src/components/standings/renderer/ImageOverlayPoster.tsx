"use client";

import { forwardRef } from "react";
import type { StandingRow } from "@/lib/types";
import type { StandingsTemplateConfig } from "@/lib/templates/standings-templates";
import { normalizeTeamName } from "@/lib/engine/normalize";

/**
 * Pixel-aligned data overlay for the 1122x1402 pre-designed 25-team PNG template.
 * Supports direct inline text editing on the poster when `isEditing` is true.
 */
export const ImageOverlayPoster = forwardRef<
  HTMLDivElement,
  {
    template: StandingsTemplateConfig;
    standings: StandingRow[];
    tournamentName: string;
    matchRangeLabel?: string;
    isEditing?: boolean;
    onUpdateTemplate?: (
      updater: (prev: StandingsTemplateConfig) => StandingsTemplateConfig
    ) => void;
  }
>(function ImageOverlayPoster(
  {
    template,
    standings,
    tournamentName,
    matchRangeLabel,
    isEditing = false,
    onUpdateTemplate,
  },
  ref
) {
  const overlay = template.overlayImage!;
  const leftRows = standings.slice(0, 13);
  const rightRows = standings.slice(13, 25);

  const firstWord =
    (tournamentName || "TOURNAMENT")
      .trim()
      .split(/\s+/)[0]
      ?.replace(/[^a-zA-Z0-9_-]/g, "") || "TOURNAMENT";
  const crestTitle = template.textOverrides?.crestTitle ?? firstWord;
  const groupLabel = template.textOverrides?.groupLabel ?? "GROUP A";
  const teamNames = template.textOverrides?.teamNames ?? {};

  const customMatchText =
    template.subtitle !== ""
      ? template.subtitle
      : matchRangeLabel || "MATCH 01 - 05";

  const canEdit = Boolean(isEditing && onUpdateTemplate);
  const editRingClass = canEdit
    ? "outline-dashed outline-2 outline-purple-500/75 bg-purple-500/10 rounded cursor-text focus:outline-solid focus:outline-[#7C3AED] focus:bg-white/25"
    : "";

  const renderColumnRows = (rows: StandingRow[], slotCount: number) => {
    return Array.from({ length: slotCount }, (_, idx) => {
      const row = rows[idx];
      if (!row) return null;

      const logoUrl =
        template.assets.teamLogos[normalizeTeamName(row.teamName)] ||
        row.teamLogoUrl;

      const displayTeamName = teamNames[row.teamName] ?? row.teamName;
      const topPct = (idx / slotCount) * 100;
      const heightPct = 100 / slotCount;

      return (
        <div
          key={row.teamName}
          style={{
            position: "absolute",
            top: `${topPct}%`,
            left: 0,
            right: 0,
            height: `${heightPct}%`,
          }}
          className="flex items-center"
        >
          {/* Team Logo (if provided) & Team Name */}
          <div
            style={{
              left: "13.5%",
              width: "26.5%",
              height: "100%",
            }}
            className="absolute flex items-center gap-2 px-1"
          >
            {logoUrl && (
              <div className="h-[24px] w-[24px] shrink-0 overflow-hidden rounded-sm">
                <img
                  src={logoUrl}
                  alt={displayTeamName}
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            {canEdit ? (
              <input
                type="text"
                value={displayTeamName}
                onChange={(e) => {
                  const val = e.target.value;
                  onUpdateTemplate?.((t) => ({
                    ...t,
                    textOverrides: {
                      ...t.textOverrides,
                      teamNames: {
                        ...(t.textOverrides?.teamNames ?? {}),
                        [row.teamName]: val,
                      },
                    },
                  }));
                }}
                style={{ color: overlay.textColor }}
                className={`w-full bg-transparent text-[16px] font-bold uppercase tracking-normal px-1 ${editRingClass}`}
              />
            ) : (
              <span
                style={{ color: overlay.textColor }}
                className="truncate text-[16px] font-bold uppercase tracking-normal"
              >
                {displayTeamName}
              </span>
            )}
          </div>

          {/* Stats (100% transparent, aligned under MP, WWCD, PP, ELIMS) */}
          <div
            style={{
              left: "40.5%",
              width: "40.2%",
              height: "100%",
              color: overlay.textColor,
              gridTemplateColumns: "18% 26% 24% 32%",
            }}
            className="absolute grid items-center text-center font-mono text-[17px] font-black tabular-nums"
          >
            <span>{row.matchesPlayed}</span>
            <span>{row.chickenDinners}</span>
            <span>{row.placementPoints}</span>
            <span>{row.totalKills}</span>
          </div>

          {/* TOTAL (100% transparent over gold pill) */}
          <div
            style={{
              left: "83.5%",
              width: "14.2%",
              height: "100%",
              color: overlay.totalTextColor,
            }}
            className="absolute flex items-center justify-center font-mono text-[18px] font-black tabular-nums"
          >
            {row.totalPoints}
          </div>
        </div>
      );
    });
  };

  return (
    <div
      ref={ref}
      style={{ width: "1122px", height: "1402px" }}
      className="relative mx-auto overflow-hidden select-none rounded-2xl shadow-2xl"
    >
      <img
        src={overlay.imageUrl}
        alt={template.name}
        className="absolute inset-0 h-full w-full object-fill"
      />

      {/* Top Eyebrow Tagline */}
      <div
        style={{
          left: "20%",
          top: "1.7%",
          width: "60%",
          height: "3.0%",
          color: overlay.textColor,
        }}
        className="absolute flex items-center justify-center"
      >
        {canEdit ? (
          <input
            type="text"
            value={template.tagline}
            onChange={(e) =>
              onUpdateTemplate?.((t) => ({ ...t, tagline: e.target.value }))
            }
            style={{ color: overlay.textColor }}
            className={`w-full bg-transparent text-center text-[16px] font-bold uppercase tracking-[0.35em] ${editRingClass}`}
          />
        ) : (
          <span className="text-[16px] font-bold uppercase tracking-[0.35em]">
            ★ {template.tagline || "ESPORTS TOURNAMENT"} ★
          </span>
        )}
      </div>

      {/* Top-Left Crest Title (single horizontal line between palm & waves) */}
      {!template.assets.tournamentLogoUrl && (
        <div
          style={{
            left: "10.0%",
            top: "14.4%",
            width: "22.5%",
            height: "4.0%",
            color: overlay.textColor,
          }}
          className="absolute flex items-center justify-center px-1 text-center"
        >
          {canEdit ? (
            <input
              type="text"
              value={crestTitle}
              onChange={(e) =>
                onUpdateTemplate?.((t) => ({
                  ...t,
                  textOverrides: {
                    ...t.textOverrides,
                    crestTitle: e.target.value,
                  },
                }))
              }
              style={{ color: overlay.textColor }}
              className={`w-full bg-transparent text-center text-[24px] font-black uppercase leading-none tracking-tight ${editRingClass}`}
            />
          ) : (
            <span className="w-full truncate whitespace-nowrap text-[24px] font-black uppercase leading-none tracking-tight">
              {crestTitle}
            </span>
          )}
        </div>
      )}

      {/* Optional Tournament Logo override inside top-left crest */}
      {template.assets.tournamentLogoUrl && (
        <div
          style={{ left: "11.5%", top: "6.5%", width: "20%", height: "14%" }}
          className="absolute flex items-center justify-center"
        >
          <img
            src={template.assets.tournamentLogoUrl}
            alt={tournamentName}
            className="max-h-full max-w-full object-contain drop-shadow-md"
          />
        </div>
      )}

      {/* Main Title (OVERALL / STANDINGS) */}
      <div
        style={{
          left: "38.5%",
          top: "5.2%",
          width: "56%",
          height: "13.2%",
        }}
        className="absolute flex flex-col justify-center gap-1 px-2"
      >
        {canEdit ? (
          <>
            <input
              type="text"
              value={template.titleTop}
              onChange={(e) =>
                onUpdateTemplate?.((t) => ({ ...t, titleTop: e.target.value }))
              }
              style={{ color: overlay.textColor }}
              className={`w-full bg-transparent text-[68px] font-black italic uppercase leading-[0.92] tracking-tight ${editRingClass}`}
            />
            <input
              type="text"
              value={template.titleMain}
              onChange={(e) =>
                onUpdateTemplate?.((t) => ({ ...t, titleMain: e.target.value }))
              }
              style={{
                color: overlay.darkMode
                  ? overlay.totalTextColor
                  : template.palette.accentColor,
              }}
              className={`w-full bg-transparent text-[72px] font-black italic uppercase leading-[0.92] tracking-tight ${editRingClass}`}
            />
          </>
        ) : (
          <>
            <div
              style={{ color: overlay.textColor }}
              className="text-[68px] font-black italic uppercase leading-[0.92] tracking-tight"
            >
              {template.titleTop || "OVERALL"}
            </div>
            <div
              style={{
                color: overlay.darkMode
                  ? overlay.totalTextColor
                  : template.palette.accentColor,
              }}
              className="text-[72px] font-black italic uppercase leading-[0.92] tracking-tight"
            >
              {template.titleMain || "STANDINGS"}
            </div>
          </>
        )}
      </div>

      {/* Group Pill (centered inside dark-blue pill) */}
      <div
        style={{
          left: "40.2%",
          top: "19.5%",
          width: "16.5%",
          height: "3.6%",
          color: "#FFFFFF",
        }}
        className="absolute flex items-center justify-center text-center"
      >
        {canEdit ? (
          <input
            type="text"
            value={groupLabel}
            onChange={(e) =>
              onUpdateTemplate?.((t) => ({
                ...t,
                textOverrides: {
                  ...t.textOverrides,
                  groupLabel: e.target.value,
                },
              }))
            }
            style={{ color: "#FFFFFF" }}
            className={`w-full bg-transparent text-center text-[19px] font-black italic uppercase tracking-wide ${editRingClass}`}
          />
        ) : (
          <span className="text-[19px] font-black italic uppercase tracking-wide">
            {groupLabel || "GROUP A"}
          </span>
        )}
      </div>

      {/* Match Range / Subtitle Pill (centered inside white pill) */}
      <div
        style={{
          left: "60.4%",
          top: "19.5%",
          width: "20.6%",
          height: "3.6%",
          color: overlay.textColor,
        }}
        className="absolute flex items-center justify-center text-center"
      >
        {canEdit ? (
          <input
            type="text"
            value={customMatchText}
            onChange={(e) =>
              onUpdateTemplate?.((t) => ({ ...t, subtitle: e.target.value }))
            }
            style={{ color: overlay.textColor }}
            className={`w-full bg-transparent text-center text-[19px] font-black italic uppercase tracking-wide ${editRingClass}`}
          />
        ) : (
          <span className="text-[19px] font-black italic uppercase tracking-wide">
            {customMatchText}
          </span>
        )}
      </div>

      {/* Left Column: Ranks 1 - 13 */}
      <div
        style={{
          left: "1.85%",
          top: "33.18%",
          width: "47.7%",
          height: "50.77%",
        }}
        className="absolute"
      >
        {renderColumnRows(leftRows, 13)}
      </div>

      {/* Right Column: Ranks 14 - 25 */}
      <div
        style={{
          left: "50.45%",
          top: "33.18%",
          width: "47.7%",
          height: "46.86%",
        }}
        className="absolute"
      >
        {renderColumnRows(rightRows, 12)}
      </div>

      {/* Footer */}
      <div
        style={{
          left: "40%",
          top: "87.8%",
          width: "20%",
          height: "7.0%",
          color: overlay.textColor,
        }}
        className="absolute flex flex-col items-center justify-center gap-0.5 text-center"
      >
        {canEdit ? (
          <>
            <input
              type="text"
              value={template.footerBadge}
              onChange={(e) =>
                onUpdateTemplate?.((t) => ({ ...t, footerBadge: e.target.value }))
              }
              style={{ color: overlay.textColor }}
              className={`w-full bg-transparent text-center text-[26px] font-black italic uppercase leading-none tracking-tight ${editRingClass}`}
            />
            <input
              type="text"
              value={template.footerSub}
              onChange={(e) =>
                onUpdateTemplate?.((t) => ({ ...t, footerSub: e.target.value }))
              }
              style={{ color: overlay.textColor }}
              className={`w-full bg-transparent text-center text-[11px] font-bold uppercase tracking-[0.3em] opacity-80 ${editRingClass}`}
            />
          </>
        ) : (
          <>
            <span className="text-[26px] font-black italic uppercase leading-none tracking-tight">
              {template.footerBadge || "BGMI"}
            </span>
            <span className="mt-1 text-[11px] font-bold uppercase tracking-[0.3em] opacity-80">
              {template.footerSub || "TOURNAMENT"}
            </span>
          </>
        )}
      </div>
    </div>
  );
});
