"use client";

import { forwardRef } from "react";
import type { StandingRow } from "@/lib/types";
import type { StandingsTemplateConfig } from "@/lib/templates/standings-templates";
import {
  buildCompositionPlan,
  deriveTournamentHighlights,
} from "@/lib/templates/composition-engine";
import { BackgroundLayer } from "@/components/standings/renderer/BackgroundLayer";
import { HeaderBlock } from "@/components/standings/renderer/HeaderBlock";
import { ChampionTreatments } from "@/components/standings/renderer/ChampionTreatments";
import { LeaderboardSection } from "@/components/standings/renderer/LeaderboardSection";
import { FooterSponsorBar } from "@/components/standings/renderer/FooterSponsorBar";
import { ImageOverlayPoster } from "@/components/standings/renderer/ImageOverlayPoster";

export const StandingsPoster = forwardRef<
  HTMLDivElement,
  {
    template: StandingsTemplateConfig;
    standings: StandingRow[];
    tournamentName: string;
    publishedMatchesCount?: number;
    matchRangeLabel?: string;
    pageIndex?: number;
    transparentOverlay?: boolean;
    isEditing?: boolean;
    onUpdateTemplate?: (
      updater: (prev: StandingsTemplateConfig) => StandingsTemplateConfig
    ) => void;
  }
>(function StandingsPoster(
  {
    template,
    standings,
    tournamentName,
    publishedMatchesCount = 0,
    matchRangeLabel = "",
    pageIndex = 0,
    transparentOverlay = false,
    isEditing = false,
    onUpdateTemplate,
  },
  ref
) {
  if (template.overlayImage && !transparentOverlay) {
    return (
      <ImageOverlayPoster
        ref={ref}
        template={template}
        standings={standings}
        tournamentName={tournamentName}
        matchRangeLabel={matchRangeLabel}
        isEditing={isEditing}
        onUpdateTemplate={onUpdateTemplate}
      />
    );
  }

  const plan = buildCompositionPlan(template, standings);
  const safePageIndex = Math.max(0, Math.min(pageIndex, plan.totalPages - 1));
  const pageRows = plan.pages[safePageIndex] ?? [];
  const highlights = deriveTournamentHighlights(standings);

  // Show champion spotlight or podium on page 1 when composition/treatment calls for it
  const showSpotlight =
    safePageIndex === 0 &&
    pageRows.length > 0 &&
    (plan.composition === "champion_spotlight" ||
      template.championTreatment === "spotlight-card");

  const showPodium =
    safePageIndex === 0 &&
    pageRows.length >= 3 &&
    (plan.composition === "top3_podium" ||
      template.championTreatment === "podium-3");

  const tableRows = showPodium
    ? pageRows.slice(3)
    : showSpotlight
    ? pageRows.slice(1)
    : pageRows;

  return (
    <div
      ref={ref}
      style={{
        width: `${plan.dimensions.width}px`,
        minHeight: `${plan.dimensions.height}px`,
        color: template.palette.textPrimary,
      }}
      className={`relative mx-auto overflow-hidden select-none flex flex-col justify-between ${
        transparentOverlay ? "bg-transparent" : "rounded-2xl shadow-2xl"
      }`}
    >
      <BackgroundLayer
        template={template}
        transparentOverlay={transparentOverlay}
      />

      {/* Optional vertical side watermark (like Summer Cup S1) */}
      {template.sideWatermark && !transparentOverlay && (
        <div
          className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 -rotate-90 text-[10px] font-black tracking-[0.4em] uppercase opacity-35"
          style={{ color: template.palette.textMuted }}
        >
          {template.sideWatermark}
        </div>
      )}

      <div className="relative z-10 flex flex-1 flex-col justify-between px-10 py-9">
        <div>
          <HeaderBlock
            template={template}
            tournamentName={tournamentName}
            publishedMatchesCount={publishedMatchesCount}
            matchRangeLabel={matchRangeLabel}
          />

          {showPodium && (
            <ChampionTreatments
              template={template}
              rows={pageRows}
              highlights={highlights}
              mode="podium"
            />
          )}

          {!showPodium && showSpotlight && (
            <ChampionTreatments
              template={template}
              rows={pageRows}
              highlights={highlights}
              mode="spotlight"
            />
          )}

          {tableRows.length > 0 || pageRows.length === 0 ? (
            <LeaderboardSection
              template={template}
              rows={tableRows}
              composition={plan.composition}
            />
          ) : null}
        </div>

        <FooterSponsorBar
          template={template}
          currentPage={safePageIndex + 1}
          totalPages={plan.totalPages}
        />
      </div>
    </div>
  );
});
