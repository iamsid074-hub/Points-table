"use client";

import { Shield } from "lucide-react";
import type { StandingsTemplateConfig } from "@/lib/templates/standings-templates";
import { getTypographyClasses } from "@/lib/templates/composition-engine";

export function HeaderBlock({
  template,
  tournamentName,
  publishedMatchesCount,
  matchRangeLabel,
}: {
  template: StandingsTemplateConfig;
  tournamentName: string;
  publishedMatchesCount: number;
  matchRangeLabel: string;
}) {
  const { palette, header, typography, assets } = template;
  const fonts = getTypographyClasses(typography.preset);
  const isLightBg =
    template.family === "minimal_elite" &&
    palette.bgPrimary.toLowerCase().startsWith("#f");
  const titleColor = isLightBg ? palette.textPrimary : "#FFFFFF";
  const subTextColor = isLightBg ? palette.textMuted : palette.textMuted;

  const LogoMark = assets.tournamentLogoUrl ? (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={assets.tournamentLogoUrl}
      alt={tournamentName}
      className="h-14 w-14 object-contain shrink-0"
    />
  ) : (
    <div
      className={`flex flex-col items-center justify-center px-4 py-3 border text-center shrink-0 ${
        template.layout.badgeStyle === "pill"
          ? "rounded-full"
          : template.layout.badgeStyle === "minimal"
          ? "rounded-lg"
          : "rounded-2xl"
      }`}
      style={{
        background: `linear-gradient(180deg, ${palette.headerBg}, ${palette.bgPrimary})`,
        borderColor: palette.borderColor,
      }}
    >
      <Shield className="h-5 w-5 mb-0.5" style={{ color: palette.accentColor }} />
      <div
        className="text-[9px] font-bold tracking-[0.18em] uppercase max-w-[120px] truncate"
        style={{ color: palette.headerText }}
      >
        {tournamentName}
      </div>
    </div>
  );

  if (header.position === "compact-bar") {
    return (
      <div className="mb-5 flex items-center justify-between gap-4 border-b pb-4" style={{ borderColor: palette.borderColor }}>
        <div className="flex items-center gap-3.5 min-w-0">
          {LogoMark}
          <div className="min-w-0">
            <div
              className="text-[10px] font-bold tracking-[0.28em] uppercase"
              style={{ color: palette.accentColor }}
            >
              {template.tagline}
            </div>
            <div
              className={`text-3xl font-black uppercase leading-none mt-1 truncate ${fonts.displayFont} ${
                typography.italicDisplay ? "italic" : ""
              }`}
              style={{ color: titleColor }}
            >
              {template.titleTop} {template.titleMain}
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div
            className="inline-block rounded-md px-3 py-1 text-xs font-extrabold tracking-wider uppercase"
            style={{
              backgroundColor: palette.accentColor,
              color: palette.headerText === "#FFFFFF" ? "#0F172A" : palette.headerText,
            }}
          >
            {template.subtitle}
          </div>
          {header.showMatchProgress && (
            <div
              className="mt-1.5 text-[11px] font-mono font-semibold"
              style={{ color: subTextColor }}
            >
              {matchRangeLabel || `${publishedMatchesCount} MATCH(ES)`}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (header.position === "left-rail") {
    return (
      <div className="mb-5 flex items-end justify-between gap-6 border-b pb-5" style={{ borderColor: palette.borderColor }}>
        <div>
          <div
            className="text-[11px] font-bold tracking-[0.28em] uppercase mb-1.5"
            style={{ color: palette.accentColor }}
          >
            {tournamentName}
          </div>
          <div
            className={`text-4xl font-black uppercase leading-[0.95] ${fonts.displayFont} ${
              typography.italicDisplay ? "italic" : ""
            }`}
            style={{ color: titleColor }}
          >
            {template.titleTop}
            <br />
            {template.titleMain}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          {LogoMark}
          <span
            className="text-xs font-bold tracking-[0.18em] uppercase"
            style={{ color: subTextColor }}
          >
            {template.subtitle}
          </span>
        </div>
      </div>
    );
  }

  // Default "top" cinematic/broadcast header
  return (
    <div className="mb-6">
      <div
        className="text-center text-[11px] font-bold tracking-[0.34em] uppercase mb-4"
        style={{ color: subTextColor }}
      >
        ★ &nbsp; {template.tagline} &nbsp; ★
      </div>

      <div className="flex items-center justify-center gap-6">
        {template.layout.badgeStyle !== "minimal" && LogoMark}

        <div className="text-center sm:text-left">
          <div
            className={`text-3xl sm:text-4xl font-black leading-none uppercase ${fonts.displayFont} ${
              typography.italicDisplay ? "italic" : ""
            }`}
            style={{ color: titleColor }}
          >
            {template.titleTop}
          </div>
          <div
            className={`text-4xl sm:text-5xl font-black leading-none uppercase mt-0.5 ${fonts.displayFont} ${
              typography.italicDisplay ? "italic" : ""
            }`}
            style={{ color: titleColor }}
          >
            {template.titleMain}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span
              className="inline-block rounded px-3 py-0.5 text-xs font-extrabold tracking-[0.18em] uppercase"
              style={{
                backgroundColor: palette.accentColor,
                color: "#0F172A",
              }}
            >
              {template.subtitle}
            </span>
            {header.showMatchProgress && matchRangeLabel && (
              <span
                className="text-xs font-mono font-bold tracking-wider uppercase"
                style={{ color: subTextColor }}
              >
                {matchRangeLabel}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
