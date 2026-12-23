import type { StandingRow } from "@/lib/types";
import {
  ASPECT_RATIO_DIMENSIONS,
  DESIGN_FAMILY_REGISTRY,
  type AspectRatioId,
  type CompositionType,
  type TypographyPreset,
} from "@/lib/templates/design-families";
import type { StandingsTemplateConfig } from "@/lib/templates/standings-templates";

export type ResolvedComposition = Exclude<CompositionType, "auto">;

export interface CompositionPlan {
  composition: ResolvedComposition;
  pageSize: number;
  totalPages: number;
  pages: StandingRow[][];
  dimensions: { width: number; height: number };
}

export interface TournamentHighlights {
  champion: StandingRow | null;
  highestFinishes: StandingRow | null;
  mostWwcd: StandingRow | null;
}

export function resolveComposition(
  template: StandingsTemplateConfig,
  teamCount: number
): ResolvedComposition {
  if (template.composition !== "auto") {
    return template.composition;
  }

  if (template.aspectRatio === "9:16") {
    return "mobile_vertical";
  }

  if (teamCount > 0 && teamCount <= 5) {
    return template.family === "minimal_elite"
      ? "social_announcement"
      : "champion_spotlight";
  }

  if (teamCount >= 17) {
    return "split_20_teams";
  }

  if (template.aspectRatio === "16:9") {
    return template.family === "live_sports_graphics"
      ? "stats_rich"
      : "split_20_teams";
  }

  const familyDefault =
    DESIGN_FAMILY_REGISTRY[template.family]?.recommendedCompositions[0];
  if (familyDefault && familyDefault !== "auto") {
    return familyDefault;
  }

  return "full_width_table";
}

export function getPageSizeForComposition(
  composition: ResolvedComposition,
  aspectRatio: AspectRatioId
): number {
  if (composition === "split_20_teams") return 20;
  if (composition === "mobile_vertical") return 20;
  if (composition === "compact_broadcast") return aspectRatio === "16:9" ? 12 : 16;
  if (composition === "top3_podium") return aspectRatio === "1:1" ? 10 : 14;
  if (composition === "champion_spotlight") return aspectRatio === "1:1" ? 10 : 14;
  if (composition === "match_by_match") return 12;
  if (composition === "stats_rich") return aspectRatio === "16:9" ? 12 : 14;
  return aspectRatio === "1:1" ? 12 : 16;
}

export function buildCompositionPlan(
  template: StandingsTemplateConfig,
  standings: StandingRow[]
): CompositionPlan {
  const composition = resolveComposition(template, standings.length);
  const dimensions = ASPECT_RATIO_DIMENSIONS[template.aspectRatio];
  const pageSize = getPageSizeForComposition(composition, template.aspectRatio);

  if (standings.length === 0) {
    return {
      composition,
      pageSize,
      totalPages: 1,
      pages: [[]],
      dimensions,
    };
  }

  const pages: StandingRow[][] = [];
  for (let i = 0; i < standings.length; i += pageSize) {
    pages.push(standings.slice(i, i + pageSize));
  }

  return {
    composition,
    pageSize,
    totalPages: pages.length,
    pages,
    dimensions,
  };
}

export function deriveTournamentHighlights(
  standings: StandingRow[]
): TournamentHighlights {
  if (standings.length === 0) {
    return { champion: null, highestFinishes: null, mostWwcd: null };
  }

  const champion = standings[0];

  let highestFinishes: StandingRow | null = null;
  for (const row of standings) {
    if (
      row.totalKills > 0 &&
      (!highestFinishes || row.totalKills > highestFinishes.totalKills)
    ) {
      highestFinishes = row;
    }
  }

  let mostWwcd: StandingRow | null = null;
  for (const row of standings) {
    if (
      row.chickenDinners > 0 &&
      (!mostWwcd || row.chickenDinners > mostWwcd.chickenDinners)
    ) {
      mostWwcd = row;
    }
  }

  return { champion, highestFinishes, mostWwcd };
}

export function getTypographyClasses(preset: TypographyPreset): {
  displayFont: string;
  bodyFont: string;
  monoFont: string;
} {
  switch (preset) {
    case "editorial-serif":
      return {
        displayFont: "font-serif tracking-tight",
        bodyFont: "font-sans",
        monoFont: "font-mono",
      };
    case "cyber-geometric":
      return {
        displayFont: "font-mono tracking-wider",
        bodyFont: "font-sans",
        monoFont: "font-mono",
      };
    case "tactical-stencil":
      return {
        displayFont: "font-sans tracking-[0.06em]",
        bodyFont: "font-sans",
        monoFont: "font-mono",
      };
    case "swiss-minimal":
      return {
        displayFont: "font-sans tracking-tighter",
        bodyFont: "font-sans",
        monoFont: "font-mono",
      };
    case "sports-sans":
    case "condensed-broadcast":
    default:
      return {
        displayFont: "font-sans tracking-tight",
        bodyFont: "font-sans",
        monoFont: "font-mono",
      };
  }
}
