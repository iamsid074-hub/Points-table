"use client";

import type { StandingsTemplateConfig } from "@/lib/templates/standings-templates";

export function BackgroundLayer({
  template,
  transparentOverlay = false,
}: {
  template: StandingsTemplateConfig;
  transparentOverlay?: boolean;
}) {
  if (transparentOverlay) {
    return null;
  }

  const { palette, background } = template;
  const intensity = Math.max(0, Math.min(100, background.decorativeIntensity)) / 100;

  return (
    <>
      {/* Base Gradient */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `linear-gradient(155deg, ${palette.bgPrimary} 0%, ${palette.bgSecondary} 54%, ${palette.bgPrimary} 100%)`,
        }}
      />

      {/* Optional Custom Background Image */}
      {background.customBgUrl && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={background.customBgUrl}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
        />
      )}

      {/* Atmospheric Spotlight Glow */}
      <div
        className="pointer-events-none absolute -top-36 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full blur-3xl"
        style={{
          backgroundColor: palette.glowColor,
          opacity: 0.28 * intensity + 0.06,
        }}
      />

      {/* Geometric SVG Shape Layers (distinct per pattern, not just gradients) */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1000 1250"
        preserveAspectRatio="none"
        style={{ opacity: 0.25 + intensity * 0.7 }}
      >
        {background.pattern === "diagonal-slashes" && (
          <g>
            {/* Bold diagonal ribbon slashes (e.g. India Series Cobalt) */}
            <polygon
              points="-80,760 1080,430 1080,550 -80,880"
              fill={palette.shapePrimary}
              fillOpacity="0.9"
            />
            <polygon
              points="-80,910 1080,580 1080,625 -80,955"
              fill={palette.shapeSecondary}
              fillOpacity="0.55"
            />
            <polygon
              points="640,-40 1060,-40 720,380 560,380"
              fill={palette.shapeSecondary}
              fillOpacity="0.35"
            />
            <polygon
              points="-60,1120 420,980 460,1260 -60,1260"
              fill={palette.shapeSecondary}
              fillOpacity="0.3"
            />
          </g>
        )}

        {background.pattern === "curved-arc-grid" && (
          <g>
            {/* Fine architectural grid + bold curved arena arc */}
            <defs>
              <pattern
                id="arena-grid"
                width="48"
                height="48"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 48 0 L 0 0 0 48"
                  fill="none"
                  stroke={palette.shapePrimary}
                  strokeOpacity="0.14"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="1000" height="1250" fill="url(#arena-grid)" />
            <path
              d="M -100,480 Q 480,140 1100,520 L 1100,780 Q 480,400 -100,740 Z"
              fill={palette.shapePrimary}
              fillOpacity="0.18"
            />
            <circle
              cx="500"
              cy="625"
              r="430"
              fill="none"
              stroke={palette.shapeSecondary}
              strokeOpacity="0.28"
              strokeWidth="2"
            />
          </g>
        )}

        {background.pattern === "split-light-beams" && (
          <g>
            <polygon
              points="180,0 320,0 560,1250 380,1250"
              fill={palette.shapePrimary}
              fillOpacity="0.18"
            />
            <polygon
              points="760,0 910,0 640,1250 540,1250"
              fill={palette.shapeSecondary}
              fillOpacity="0.22"
            />
            <rect
              x="0"
              y="265"
              width="1000"
              height="3"
              fill={palette.shapePrimary}
              fillOpacity="0.35"
            />
          </g>
        )}

        {background.pattern === "cyber-hex-hud" && (
          <g>
            <defs>
              <pattern
                id="cyber-hex"
                width="60"
                height="52"
                patternUnits="userSpaceOnUse"
              >
                <polygon
                  points="30,2 56,15 56,37 30,50 4,37 4,15"
                  fill="none"
                  stroke={palette.shapePrimary}
                  strokeOpacity="0.16"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="1000" height="1250" fill="url(#cyber-hex)" />
            {/* HUD corner brackets */}
            <path
              d="M 40,90 L 40,40 L 120,40 M 880,40 L 960,40 L 960,90 M 40,1160 L 40,1210 L 120,1210 M 880,1210 L 960,1210 L 960,1160"
              fill="none"
              stroke={palette.shapePrimary}
              strokeWidth="3"
              strokeOpacity="0.7"
            />
            <polygon
              points="0,310 180,310 210,340 0,340"
              fill={palette.shapeSecondary}
              fillOpacity="0.3"
            />
          </g>
        )}

        {background.pattern === "tactical-chevrons" && (
          <g>
            <polyline
              points="-40,220 500,80 1040,220"
              fill="none"
              stroke={palette.shapePrimary}
              strokeWidth="22"
              strokeOpacity="0.16"
            />
            <polyline
              points="-40,290 500,150 1040,290"
              fill="none"
              stroke={palette.shapeSecondary}
              strokeWidth="10"
              strokeOpacity="0.22"
            />
            <polygon
              points="0,960 1000,840 1000,1250 0,1250"
              fill={palette.shapeSecondary}
              fillOpacity="0.16"
            />
          </g>
        )}

        {background.pattern === "minimal-frames" && (
          <g>
            <rect
              x="36"
              y="36"
              width="928"
              height="1178"
              fill="none"
              stroke={palette.shapePrimary}
              strokeWidth="1.5"
              strokeOpacity="0.5"
            />
            <line
              x1="36"
              y1="230"
              x2="964"
              y2="230"
              stroke={palette.shapeSecondary}
              strokeWidth="1"
              strokeOpacity="0.25"
            />
          </g>
        )}

        {(background.pattern === "grid" || background.pattern === "radial-glow") && (
          <g>
            <circle
              cx="500"
              cy="220"
              r="340"
              fill="none"
              stroke={palette.shapePrimary}
              strokeOpacity="0.18"
              strokeWidth="1.5"
            />
            <circle
              cx="500"
              cy="220"
              r="460"
              fill="none"
              stroke={palette.shapeSecondary}
              strokeOpacity="0.12"
              strokeWidth="1"
            />
          </g>
        )}
      </svg>

      {/* Subtle Noise Grain Overlay */}
      {background.showNoiseGrain && (
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06] mix-blend-overlay"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.8) 0.5px, transparent 0.5px)",
            backgroundSize: "3px 3px",
          }}
        />
      )}
    </>
  );
}
