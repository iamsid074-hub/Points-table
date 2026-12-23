import type { StandingRow } from "@/lib/types";
import type { CompositionPlan } from "@/lib/templates/composition-engine";
import type { StandingsTemplateConfig } from "@/lib/templates/standings-templates";

export interface QualityCheckItem {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

export interface QualityControlReport {
  passed: boolean;
  checks: QualityCheckItem[];
}

export function validatePosterQualityControl(params: {
  template: StandingsTemplateConfig;
  standings: StandingRow[];
  plan: CompositionPlan;
}): QualityControlReport {
  const { template, standings, plan } = params;
  const renderedCount = plan.pages.reduce((sum, p) => sum + p.length, 0);

  const allTeamsIncluded = renderedCount === standings.length;
  const rankingsValid = standings.every((r, idx) => r.rank === idx + 1);
  const pointsConsistent = standings.every(
    (r) =>
      Math.abs(
        Number((r.placementPoints + r.finishPoints).toFixed(2)) - r.totalPoints
      ) < 0.01
  );

  const anyColumnVisible =
    template.columns.mp ||
    template.columns.wwcd ||
    template.columns.placePts ||
    template.columns.finishes ||
    template.columns.total;

  const dimensionsValid =
    plan.dimensions.width >= 1080 && plan.dimensions.height >= 1080;

  const checks: QualityCheckItem[] = [
    {
      id: "all-teams",
      label: "All Teams Mapped",
      ok: allTeamsIncluded,
      detail: `${renderedCount}/${standings.length} teams across ${plan.totalPages} page(s)`,
    },
    {
      id: "rank-integrity",
      label: "Rank & Point Integrity",
      ok: rankingsValid && pointsConsistent,
      detail:
        rankingsValid && pointsConsistent
          ? "Deterministic totals verified"
          : "Rank or point mismatch detected",
    },
    {
      id: "readable-columns",
      label: "Column Readability",
      ok: anyColumnVisible,
      detail: anyColumnVisible
        ? "Primary stat columns active"
        : "Enable at least one stat column",
    },
    {
      id: "aspect-bounds",
      label: "Output Dimensions",
      ok: dimensionsValid,
      detail: `${plan.dimensions.width}×${plan.dimensions.height} (${template.aspectRatio})`,
    },
  ];

  return {
    passed: checks.every((c) => c.ok),
    checks,
  };
}
