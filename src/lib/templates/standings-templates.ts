import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type {
  AspectRatioId,
  BackgroundShapePattern,
  ChampionTreatment,
  CompositionType,
  DesignFamilyId,
  HeaderPosition,
  TypographyPreset,
} from "@/lib/templates/design-families";

export interface TemplateColumnsConfig {
  mp: boolean;
  wwcd: boolean;
  placePts: boolean;
  finishes: boolean;
  total: boolean;
  avgPlace: boolean;
  avgFinishes: boolean;
  rankDelta: boolean;
}

export interface StandingsTemplateConfig {
  id: string;
  name: string;
  source: "preset" | "gemini_prompt" | "gemini_reference_image";
  createdAt: string;
  family: DesignFamilyId;
  composition: CompositionType;
  aspectRatio: AspectRatioId;
  tagline: string;
  titleTop: string;
  titleMain: string;
  subtitle: string;
  footerBadge: string;
  footerSub: string;
  sideWatermark: string;
  palette: {
    bgPrimary: string;
    bgSecondary: string;
    glowColor: string;
    shapePrimary: string;
    shapeSecondary: string;
    headerBg: string;
    headerText: string;
    rowBg: string;
    rowAltBg: string;
    rank1Bg: string;
    rank1Text: string;
    rank1BadgeBg: string;
    rank2BadgeBg: string;
    rank3BadgeBg: string;
    accentColor: string;
    totalColBg: string;
    totalColText: string;
    borderColor: string;
    textPrimary: string;
    textMuted: string;
  };
  typography: {
    preset: TypographyPreset;
    uppercaseHeaders: boolean;
    italicDisplay: boolean;
  };
  background: {
    pattern: BackgroundShapePattern;
    decorativeIntensity: number; // 0..100
    showNoiseGrain: boolean;
    customBgUrl: string | null;
  };
  header: {
    position: HeaderPosition;
    showMatchProgress: boolean;
  };
  championTreatment: ChampionTreatment;
  columns: TemplateColumnsConfig;
  assets: {
    tournamentLogoUrl: string | null;
    sponsorLogos: string[];
    teamLogos: Record<string, string>;
  };
  layout: {
    skewRows: boolean;
    uppercaseHeaders: boolean;
    showCrownOnWwcd: boolean;
    badgeStyle: "shield" | "pill" | "minimal";
    bgPattern: string;
  };
  overlayImage?: {
    imageUrl: string;
    darkMode: boolean;
    rowBgCover: string;
    rank1BgCover: string;
    totalBgCover: string;
    textColor: string;
    totalTextColor: string;
  };
  textOverrides?: {
    crestTitle?: string;
    groupLabel?: string;
    teamNames?: Record<string, string>;
  };
}

const DEFAULT_COLUMNS: TemplateColumnsConfig = {
  mp: true,
  wwcd: true,
  placePts: true,
  finishes: true,
  total: true,
  avgPlace: false,
  avgFinishes: false,
  rankDelta: true,
};

export const PRESET_STANDINGS_TEMPLATES: StandingsTemplateConfig[] = [
  {
    id: "preset-img-beach-sunset",
    name: "Beach Sunset (25T)",
    source: "preset",
    createdAt: "2026-12-23T00:00:00.000Z",
    family: "cinematic_championship",
    composition: "split_20_teams",
    aspectRatio: "4:5",
    tagline: "ESPORTS TOURNAMENT",
    titleTop: "OVERALL",
    titleMain: "STANDINGS",
    subtitle: "MATCH 01 - 05",
    footerBadge: "BGMI",
    footerSub: "TOURNAMENT",
    sideWatermark: "",
    palette: {
      bgPrimary: "#FAF5EB",
      bgSecondary: "#F3E8D2",
      glowColor: "#D97706",
      shapePrimary: "#F59E0B",
      shapeSecondary: "#0284C7",
      headerBg: "#0A2342",
      headerText: "#FFFFFF",
      rowBg: "#F8F5EE",
      rowAltBg: "#F4EFE6",
      rank1Bg: "#F8F5EE",
      rank1Text: "#0F172A",
      rank1BadgeBg: "#F5B800",
      rank2BadgeBg: "#CBD5E1",
      rank3BadgeBg: "#D97706",
      accentColor: "#D97706",
      totalColBg: "#FBE5C0",
      totalColText: "#0F172A",
      borderColor: "rgba(217, 119, 6, 0.25)",
      textPrimary: "#0F172A",
      textMuted: "#475569",
    },
    typography: {
      preset: "editorial-serif",
      uppercaseHeaders: true,
      italicDisplay: true,
    },
    background: {
      pattern: "split-light-beams",
      decorativeIntensity: 75,
      showNoiseGrain: false,
      customBgUrl: "/templates/Beach Sunset Esports Standings Template.png",
    },
    header: { position: "top", showMatchProgress: true },
    championTreatment: "gold-row",
    columns: { ...DEFAULT_COLUMNS, rankDelta: false },
    assets: { tournamentLogoUrl: null, sponsorLogos: [], teamLogos: {} },
    layout: {
      skewRows: false,
      uppercaseHeaders: true,
      showCrownOnWwcd: false,
      badgeStyle: "shield",
      bgPattern: "split-light-beams",
    },
    overlayImage: {
      imageUrl: "/templates/Beach Sunset Esports Standings Template.png",
      darkMode: false,
      rowBgCover: "#F6F4EF",
      rank1BgCover: "#F6F4EF",
      totalBgCover: "#FAE4BF",
      textColor: "#0F172A",
      totalTextColor: "#0A2342",
    },
  },
  {
    id: "preset-cobalt-slash",
    name: "India Series Cobalt",
    source: "preset",
    createdAt: "2026-12-23T00:00:00.000Z",
    family: "professional_broadcast",
    composition: "auto",
    aspectRatio: "4:5",
    tagline: "#MAKEYOURMARK",
    titleTop: "OVERALL",
    titleMain: "STANDINGS",
    subtitle: "GROUP STAGE  ·  OFFICIAL STANDINGS",
    footerBadge: "QUARTER FINALS",
    footerSub: "OFFICIAL BROADCAST",
    sideWatermark: "",
    palette: {
      bgPrimary: "#0A4A8A",
      bgSecondary: "#062C59",
      glowColor: "#1D7AFC",
      shapePrimary: "#F5B800",
      shapeSecondary: "#0D63B8",
      headerBg: "#18181B",
      headerText: "#FFFFFF",
      rowBg: "#F5F3EE",
      rowAltBg: "#ECE8DF",
      rank1Bg: "#F5B800",
      rank1Text: "#111827",
      rank1BadgeBg: "#F5B800",
      rank2BadgeBg: "#CBD5E1",
      rank3BadgeBg: "#D97706",
      accentColor: "#F5B800",
      totalColBg: "rgba(24, 24, 27, 0.06)",
      totalColText: "#111827",
      borderColor: "rgba(17, 24, 39, 0.16)",
      textPrimary: "#111827",
      textMuted: "#E2E8F0",
    },
    typography: {
      preset: "condensed-broadcast",
      uppercaseHeaders: true,
      italicDisplay: false,
    },
    background: {
      pattern: "diagonal-slashes",
      decorativeIntensity: 85,
      showNoiseGrain: true,
      customBgUrl: null,
    },
    header: {
      position: "top",
      showMatchProgress: true,
    },
    championTreatment: "gold-row",
    columns: { ...DEFAULT_COLUMNS, rankDelta: false },
    assets: { tournamentLogoUrl: null, sponsorLogos: [], teamLogos: {} },
    layout: {
      skewRows: false,
      uppercaseHeaders: true,
      showCrownOnWwcd: true,
      badgeStyle: "shield",
      bgPattern: "diagonal-slashes",
    },
  },
  {
    id: "preset-queens-crimson",
    name: "Queens Crimson Arc",
    source: "preset",
    createdAt: "2026-12-23T00:00:00.000Z",
    family: "cinematic_championship",
    composition: "champion_spotlight",
    aspectRatio: "4:5",
    tagline: "CHAMPIONSHIP FINALS",
    titleTop: "GRAND",
    titleMain: "FINALS",
    subtitle: "+ OVERALL STANDINGS +",
    footerBadge: "FINALS",
    footerSub: "CHAMPIONSHIP SERIES",
    sideWatermark: "",
    palette: {
      bgPrimary: "#1C0406",
      bgSecondary: "#6B0F14",
      glowColor: "#DC2626",
      shapePrimary: "#EF4444",
      shapeSecondary: "#991B1B",
      headerBg: "#F3E5AB",
      headerText: "#1F0909",
      rowBg: "rgba(92, 14, 18, 0.88)",
      rowAltBg: "rgba(68, 9, 12, 0.92)",
      rank1Bg: "#FDE68A",
      rank1Text: "#1C0406",
      rank1BadgeBg: "#F59E0B",
      rank2BadgeBg: "#E2E8F0",
      rank3BadgeBg: "#D97706",
      accentColor: "#FBBF24",
      totalColBg: "rgba(251, 191, 36, 0.14)",
      totalColText: "#FEF3C7",
      borderColor: "rgba(243, 229, 171, 0.25)",
      textPrimary: "#FFFBEB",
      textMuted: "#FDE68A",
    },
    typography: {
      preset: "editorial-serif",
      uppercaseHeaders: true,
      italicDisplay: false,
    },
    background: {
      pattern: "curved-arc-grid",
      decorativeIntensity: 80,
      showNoiseGrain: false,
      customBgUrl: null,
    },
    header: {
      position: "top",
      showMatchProgress: true,
    },
    championTreatment: "spotlight-card",
    columns: { ...DEFAULT_COLUMNS },
    assets: { tournamentLogoUrl: null, sponsorLogos: [], teamLogos: {} },
    layout: {
      skewRows: false,
      uppercaseHeaders: true,
      showCrownOnWwcd: true,
      badgeStyle: "shield",
      bgPattern: "curved-arc-grid",
    },
  },
  {
    id: "preset-summer-split20",
    name: "Summer Split-20 Gold",
    source: "preset",
    createdAt: "2026-12-23T00:00:00.000Z",
    family: "tactical_warfare",
    composition: "split_20_teams",
    aspectRatio: "4:5",
    tagline: "SUMMER CUP SERIES",
    titleTop: "OVERALL",
    titleMain: "STANDINGS",
    subtitle: "GRAND FINALE",
    footerBadge: "FINALS",
    footerSub: "TOURNAMENT",
    sideWatermark: "SUMMER CUP S1",
    palette: {
      bgPrimary: "#1B0F05",
      bgSecondary: "#78350F",
      glowColor: "#F59E0B",
      shapePrimary: "#FBBF24",
      shapeSecondary: "#B45309",
      headerBg: "#FDE047",
      headerText: "#1C1917",
      rowBg: "rgba(18, 14, 10, 0.90)",
      rowAltBg: "rgba(28, 22, 16, 0.94)",
      rank1Bg: "#FEF08A",
      rank1Text: "#1C1917",
      rank1BadgeBg: "#F59E0B",
      rank2BadgeBg: "#CBD5E1",
      rank3BadgeBg: "#D97706",
      accentColor: "#FBBF24",
      totalColBg: "rgba(251, 191, 36, 0.16)",
      totalColText: "#FEF08A",
      borderColor: "rgba(253, 224, 71, 0.25)",
      textPrimary: "#FAFAF9",
      textMuted: "#FDE68A",
    },
    typography: {
      preset: "tactical-stencil",
      uppercaseHeaders: true,
      italicDisplay: false,
    },
    background: {
      pattern: "split-light-beams",
      decorativeIntensity: 85,
      showNoiseGrain: true,
      customBgUrl: null,
    },
    header: {
      position: "top",
      showMatchProgress: false,
    },
    championTreatment: "gold-row",
    columns: { ...DEFAULT_COLUMNS, wwcd: false },
    assets: { tournamentLogoUrl: null, sponsorLogos: [], teamLogos: {} },
    layout: {
      skewRows: false,
      uppercaseHeaders: true,
      showCrownOnWwcd: true,
      badgeStyle: "shield",
      bgPattern: "split-light-beams",
    },
  },
  {
    id: "preset-cyber-arena",
    name: "Cyber Arena HUD",
    source: "preset",
    createdAt: "2026-12-23T00:00:00.000Z",
    family: "futuristic_cyber_arena",
    composition: "top3_podium",
    aspectRatio: "4:5",
    tagline: "NEON PROTOCOL",
    titleTop: "ARENA",
    titleMain: "STANDINGS",
    subtitle: "CYBER LEAGUE  ·  VERIFIED FEED",
    footerBadge: "CYBER",
    footerSub: "PRO CIRCUIT",
    sideWatermark: "",
    palette: {
      bgPrimary: "#070B19",
      bgSecondary: "#160E3A",
      glowColor: "#06B6D4",
      shapePrimary: "#22D3EE",
      shapeSecondary: "#7C3AED",
      headerBg: "#0E7490",
      headerText: "#ECFEFF",
      rowBg: "rgba(15, 23, 42, 0.88)",
      rowAltBg: "rgba(11, 17, 32, 0.94)",
      rank1Bg: "#CFFAFE",
      rank1Text: "#083344",
      rank1BadgeBg: "#F59E0B",
      rank2BadgeBg: "#CBD5E1",
      rank3BadgeBg: "#D97706",
      accentColor: "#22D3EE",
      totalColBg: "rgba(6, 182, 212, 0.2)",
      totalColText: "#67E8F9",
      borderColor: "rgba(34, 211, 238, 0.28)",
      textPrimary: "#F0FDFA",
      textMuted: "#A5F3FC",
    },
    typography: {
      preset: "cyber-geometric",
      uppercaseHeaders: true,
      italicDisplay: true,
    },
    background: {
      pattern: "cyber-hex-hud",
      decorativeIntensity: 80,
      showNoiseGrain: false,
      customBgUrl: null,
    },
    header: {
      position: "compact-bar",
      showMatchProgress: true,
    },
    championTreatment: "podium-3",
    columns: { ...DEFAULT_COLUMNS, avgFinishes: true },
    assets: { tournamentLogoUrl: null, sponsorLogos: [], teamLogos: {} },
    layout: {
      skewRows: true,
      uppercaseHeaders: true,
      showCrownOnWwcd: true,
      badgeStyle: "pill",
      bgPattern: "cyber-hex-hud",
    },
  },
  {
    id: "preset-minimal-elite",
    name: "Minimal Elite White",
    source: "preset",
    createdAt: "2026-12-23T00:00:00.000Z",
    family: "minimal_elite",
    composition: "full_width_table",
    aspectRatio: "4:5",
    tagline: "CHAMPIONSHIP EDITION",
    titleTop: "OFFICIAL",
    titleMain: "STANDINGS",
    subtitle: "VERIFIED TOURNAMENT TABLE",
    footerBadge: "ELITE",
    footerSub: "PRO SERIES",
    sideWatermark: "",
    palette: {
      bgPrimary: "#F8FAFC",
      bgSecondary: "#E2E8F0",
      glowColor: "#94A3B8",
      shapePrimary: "#CBD5E1",
      shapeSecondary: "#64748B",
      headerBg: "#0F172A",
      headerText: "#F8FAFC",
      rowBg: "#FFFFFF",
      rowAltBg: "#F1F5F9",
      rank1Bg: "#FEF3C7",
      rank1Text: "#0F172A",
      rank1BadgeBg: "#F59E0B",
      rank2BadgeBg: "#CBD5E1",
      rank3BadgeBg: "#D97706",
      accentColor: "#0F172A",
      totalColBg: "rgba(15, 23, 42, 0.06)",
      totalColText: "#0F172A",
      borderColor: "rgba(15, 23, 42, 0.12)",
      textPrimary: "#0F172A",
      textMuted: "#475569",
    },
    typography: {
      preset: "swiss-minimal",
      uppercaseHeaders: true,
      italicDisplay: false,
    },
    background: {
      pattern: "minimal-frames",
      decorativeIntensity: 55,
      showNoiseGrain: false,
      customBgUrl: null,
    },
    header: {
      position: "left-rail",
      showMatchProgress: true,
    },
    championTreatment: "minimal-badge",
    columns: { ...DEFAULT_COLUMNS, avgPlace: true },
    assets: { tournamentLogoUrl: null, sponsorLogos: [], teamLogos: {} },
    layout: {
      skewRows: false,
      uppercaseHeaders: true,
      showCrownOnWwcd: true,
      badgeStyle: "minimal",
      bgPattern: "minimal-frames",
    },
  },
  {
    id: "preset-live-sports",
    name: "Live Sports Desk",
    source: "preset",
    createdAt: "2026-12-23T00:00:00.000Z",
    family: "live_sports_graphics",
    composition: "stats_rich",
    aspectRatio: "16:9",
    tagline: "LIVE COVERAGE",
    titleTop: "STANDINGS",
    titleMain: "DESK",
    subtitle: "LIVE RANKINGS & TELEMETRY",
    footerBadge: "LIVE",
    footerSub: "BROADCAST FEED",
    sideWatermark: "",
    palette: {
      bgPrimary: "#090D16",
      bgSecondary: "#131C31",
      glowColor: "#2563EB",
      shapePrimary: "#3B82F6",
      shapeSecondary: "#10B981",
      headerBg: "#1E3A8A",
      headerText: "#FFFFFF",
      rowBg: "rgba(17, 24, 39, 0.90)",
      rowAltBg: "rgba(13, 19, 33, 0.95)",
      rank1Bg: "#FEF3C7",
      rank1Text: "#0F172A",
      rank1BadgeBg: "#F59E0B",
      rank2BadgeBg: "#CBD5E1",
      rank3BadgeBg: "#D97706",
      accentColor: "#3B82F6",
      totalColBg: "rgba(37, 99, 235, 0.22)",
      totalColText: "#93C5FD",
      borderColor: "rgba(59, 130, 246, 0.26)",
      textPrimary: "#F8FAFC",
      textMuted: "#93C5FD",
    },
    typography: {
      preset: "sports-sans",
      uppercaseHeaders: true,
      italicDisplay: true,
    },
    background: {
      pattern: "tactical-chevrons",
      decorativeIntensity: 70,
      showNoiseGrain: false,
      customBgUrl: null,
    },
    header: {
      position: "compact-bar",
      showMatchProgress: true,
    },
    championTreatment: "podium-3",
    columns: { ...DEFAULT_COLUMNS, avgPlace: true, avgFinishes: true },
    assets: { tournamentLogoUrl: null, sponsorLogos: [], teamLogos: {} },
    layout: {
      skewRows: false,
      uppercaseHeaders: true,
      showCrownOnWwcd: true,
      badgeStyle: "pill",
      bgPattern: "tactical-chevrons",
    },
  },
];

/**
 * Normalizes legacy v1 templates stored in `.data/standings-templates.json`
 * so existing user templates upgrade seamlessly without breaking.
 */
export function normalizeTemplateConfig(
  raw: Partial<StandingsTemplateConfig>
): StandingsTemplateConfig {
  const base = PRESET_STANDINGS_TEMPLATES[0];
  const palette = { ...base.palette, ...(raw.palette ?? {}) };
  if (!raw.palette?.shapePrimary) palette.shapePrimary = palette.accentColor;
  if (!raw.palette?.shapeSecondary) palette.shapeSecondary = palette.glowColor;

  const pattern = (raw.background?.pattern ??
    raw.layout?.bgPattern ??
    "diagonal-slashes") as BackgroundShapePattern;

  return {
    ...base,
    ...raw,
    id: raw.id || `tpl-${randomUUID().slice(0, 8)}`,
    name: raw.name || "Custom Template",
    source: raw.source || "preset",
    createdAt: raw.createdAt || new Date().toISOString(),
    family: raw.family || "professional_broadcast",
    composition: raw.composition || "auto",
    aspectRatio: raw.aspectRatio || "4:5",
    sideWatermark: raw.sideWatermark ?? "",
    palette,
    typography: {
      preset: raw.typography?.preset || "condensed-broadcast",
      uppercaseHeaders:
        raw.typography?.uppercaseHeaders ??
        raw.layout?.uppercaseHeaders ??
        true,
      italicDisplay: raw.typography?.italicDisplay ?? false,
    },
    background: {
      pattern,
      decorativeIntensity: raw.background?.decorativeIntensity ?? 75,
      showNoiseGrain: raw.background?.showNoiseGrain ?? false,
      customBgUrl: raw.background?.customBgUrl ?? null,
    },
    header: {
      position: raw.header?.position || "top",
      showMatchProgress: raw.header?.showMatchProgress ?? true,
    },
    championTreatment: raw.championTreatment || "gold-row",
    columns: { ...DEFAULT_COLUMNS, ...(raw.columns ?? {}) },
    assets: {
      tournamentLogoUrl: raw.assets?.tournamentLogoUrl ?? null,
      sponsorLogos: raw.assets?.sponsorLogos ?? [],
      teamLogos: raw.assets?.teamLogos ?? {},
    },
    layout: {
      skewRows: raw.layout?.skewRows ?? false,
      uppercaseHeaders: raw.layout?.uppercaseHeaders ?? true,
      showCrownOnWwcd: raw.layout?.showCrownOnWwcd ?? true,
      badgeStyle: raw.layout?.badgeStyle || "shield",
      bgPattern: pattern,
    },
    ...(raw.overlayImage ? { overlayImage: raw.overlayImage } : {}),
  };
}

const TEMPLATES_FILE = path.resolve(
  process.cwd(),
  ".data",
  "standings-templates.json"
);

export function listStandingsTemplates(): StandingsTemplateConfig[] {
  return PRESET_STANDINGS_TEMPLATES.filter((t) => Boolean(t.overlayImage));
}

export function saveStandingsTemplate(
  tpl: Omit<StandingsTemplateConfig, "id" | "createdAt">
): StandingsTemplateConfig {
  const dir = path.dirname(TEMPLATES_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  let existing: StandingsTemplateConfig[] = [];
  if (fs.existsSync(TEMPLATES_FILE)) {
    try {
      existing = JSON.parse(
        fs.readFileSync(TEMPLATES_FILE, "utf8")
      ) as StandingsTemplateConfig[];
    } catch {
      existing = [];
    }
  }

  const created = normalizeTemplateConfig({
    ...tpl,
    id: `tpl-${randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
  });

  existing.unshift(created);
  fs.writeFileSync(TEMPLATES_FILE, JSON.stringify(existing, null, 2), "utf8");
  return created;
}
