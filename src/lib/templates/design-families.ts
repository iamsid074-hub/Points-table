export type DesignFamilyId =
  | "cinematic_championship"
  | "professional_broadcast"
  | "futuristic_cyber_arena"
  | "minimal_elite"
  | "tactical_warfare"
  | "live_sports_graphics";

export type CompositionType =
  | "auto"
  | "full_width_table"
  | "split_20_teams"
  | "champion_spotlight"
  | "top3_podium"
  | "compact_broadcast"
  | "match_by_match"
  | "stats_rich"
  | "mobile_vertical"
  | "social_announcement";

export type AspectRatioId = "4:5" | "9:16" | "16:9" | "1:1";

export type BackgroundShapePattern =
  | "diagonal-slashes"
  | "curved-arc-grid"
  | "split-light-beams"
  | "tactical-chevrons"
  | "cyber-hex-hud"
  | "minimal-frames"
  | "radial-glow"
  | "grid";

export type HeaderPosition = "top" | "left-rail" | "compact-bar";
export type ChampionTreatment =
  | "spotlight-card"
  | "podium-3"
  | "gold-row"
  | "minimal-badge";

export type TypographyPreset =
  | "condensed-broadcast"
  | "editorial-serif"
  | "cyber-geometric"
  | "swiss-minimal"
  | "tactical-stencil"
  | "sports-sans";

export interface AspectDimensions {
  id: AspectRatioId;
  label: string;
  width: number;
  height: number;
}

export const ASPECT_RATIO_DIMENSIONS: Record<AspectRatioId, AspectDimensions> = {
  "4:5": { id: "4:5", label: "Instagram Portrait (4:5)", width: 1080, height: 1350 },
  "9:16": { id: "9:16", label: "Instagram Story (9:16)", width: 1080, height: 1920 },
  "16:9": { id: "16:9", label: "Broadcast 16:9", width: 1920, height: 1080 },
  "1:1": { id: "1:1", label: "Square Social (1:1)", width: 1080, height: 1080 },
};

export interface DesignFamilyMeta {
  id: DesignFamilyId;
  name: string;
  description: string;
  defaultPattern: BackgroundShapePattern;
  defaultTypography: TypographyPreset;
  defaultChampionTreatment: ChampionTreatment;
  defaultHeaderPosition: HeaderPosition;
  recommendedCompositions: CompositionType[];
}

export const DESIGN_FAMILY_REGISTRY: Record<DesignFamilyId, DesignFamilyMeta> = {
  cinematic_championship: {
    id: "cinematic_championship",
    name: "Cinematic Championship",
    description: "Dramatic trophy & champion spotlight, curved arcs, gold/silver/bronze hierarchy.",
    defaultPattern: "curved-arc-grid",
    defaultTypography: "editorial-serif",
    defaultChampionTreatment: "spotlight-card",
    defaultHeaderPosition: "top",
    recommendedCompositions: ["champion_spotlight", "top3_podium", "full_width_table"],
  },
  professional_broadcast: {
    id: "professional_broadcast",
    name: "Professional Broadcast",
    description: "TV broadcast scoreboard geometry, diagonal slashes, crisp tabular contrast.",
    defaultPattern: "diagonal-slashes",
    defaultTypography: "condensed-broadcast",
    defaultChampionTreatment: "gold-row",
    defaultHeaderPosition: "top",
    recommendedCompositions: ["full_width_table", "split_20_teams", "compact_broadcast"],
  },
  futuristic_cyber_arena: {
    id: "futuristic_cyber_arena",
    name: "Futuristic Cyber Arena",
    description: "HUD brackets, cyan/purple/electric accents, technical hex & grid geometry.",
    defaultPattern: "cyber-hex-hud",
    defaultTypography: "cyber-geometric",
    defaultChampionTreatment: "spotlight-card",
    defaultHeaderPosition: "compact-bar",
    recommendedCompositions: ["top3_podium", "split_20_teams", "stats_rich"],
  },
  minimal_elite: {
    id: "minimal_elite",
    name: "Minimal Elite",
    description: "High-key white & silver editorial layout with refined typography and zero clutter.",
    defaultPattern: "minimal-frames",
    defaultTypography: "swiss-minimal",
    defaultChampionTreatment: "minimal-badge",
    defaultHeaderPosition: "left-rail",
    recommendedCompositions: ["full_width_table", "social_announcement", "stats_rich"],
  },
  tactical_warfare: {
    id: "tactical_warfare",
    name: "Tactical Warfare",
    description: "Military-inspired dark matte textures, chevron shapes, amber & olive accents.",
    defaultPattern: "tactical-chevrons",
    defaultTypography: "tactical-stencil",
    defaultChampionTreatment: "gold-row",
    defaultHeaderPosition: "top",
    recommendedCompositions: ["split_20_teams", "full_width_table", "match_by_match"],
  },
  live_sports_graphics: {
    id: "live_sports_graphics",
    name: "Live Sports Graphics",
    description: "Broadcast coverage scoreboard with match progress, rank deltas, and live stats.",
    defaultPattern: "split-light-beams",
    defaultTypography: "sports-sans",
    defaultChampionTreatment: "podium-3",
    defaultHeaderPosition: "compact-bar",
    recommendedCompositions: ["compact_broadcast", "stats_rich", "match_by_match"],
  },
};

export const COMPOSITION_LABELS: Record<CompositionType, string> = {
  auto: "Auto (Smart Data-Driven)",
  full_width_table: "Full-Width Leaderboard",
  split_20_teams: "Split-Column (20 Teams)",
  champion_spotlight: "Champion Spotlight + Standings",
  top3_podium: "Top-3 Podium + Standings",
  compact_broadcast: "Compact Broadcast Scoreboard",
  match_by_match: "Detailed Match-by-Match",
  stats_rich: "Statistics-Rich Leaderboard",
  mobile_vertical: "Mobile Vertical (9:16)",
  social_announcement: "Social Announcement",
};
