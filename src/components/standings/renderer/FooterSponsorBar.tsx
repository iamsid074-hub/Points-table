"use client";

import type { StandingsTemplateConfig } from "@/lib/templates/standings-templates";

export function FooterSponsorBar({
  template,
  currentPage,
  totalPages,
}: {
  template: StandingsTemplateConfig;
  currentPage: number;
  totalPages: number;
}) {
  const { palette, assets } = template;
  const isLightBg =
    template.family === "minimal_elite" &&
    palette.bgPrimary.toLowerCase().startsWith("#f");
  const mutedColor = isLightBg ? palette.textMuted : palette.textMuted;

  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 pt-3">
      <div
        className="text-[11px] font-extrabold tracking-[0.22em] uppercase"
        style={{ color: mutedColor }}
      >
        {template.tagline}
      </div>

      {assets.sponsorLogos.length > 0 && (
        <div className="flex items-center gap-3">
          {assets.sponsorLogos.map((url, idx) => (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              key={idx}
              src={url}
              alt={`Sponsor ${idx + 1}`}
              className="h-6 max-w-[90px] object-contain opacity-90"
            />
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        {totalPages > 1 && (
          <span
            className="rounded px-2.5 py-1 text-[10px] font-mono font-bold uppercase border"
            style={{
              borderColor: palette.borderColor,
              color: mutedColor,
            }}
          >
            PAGE {currentPage} / {totalPages}
          </span>
        )}
        <span
          className="rounded px-3.5 py-1 text-xs font-black tracking-wider uppercase"
          style={{
            backgroundColor: palette.accentColor,
            color: "#0F172A",
          }}
        >
          {template.footerBadge}
        </span>
      </div>
    </div>
  );
}
