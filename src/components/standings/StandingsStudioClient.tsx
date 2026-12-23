"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { toJpeg, toPng } from "html-to-image";
import {
  Sparkles,
  Download,
  SlidersHorizontal,
  Check,
  ArrowRight,
} from "lucide-react";
import type { StandingRow } from "@/lib/types";
import type { StandingsTemplateConfig } from "@/lib/templates/standings-templates";
import { buildCompositionPlan } from "@/lib/templates/composition-engine";
import { StandingsPoster } from "@/components/standings/StandingsPoster";

export function StandingsStudioClient({
  tournamentName,
  publishedMatchesCount,
  matchRangeLabel = "",
  standings,
  initialTemplates,
  initialView = "poster",
}: {
  tournamentName: string;
  publishedMatchesCount: number;
  matchRangeLabel?: string;
  standings: StandingRow[];
  initialTemplates: StandingsTemplateConfig[];
  initialView?: "poster" | "table";
}) {
  const posterRef = useRef<HTMLDivElement>(null);

  const [templates] =
    useState<StandingsTemplateConfig[]>(initialTemplates);
  const [activeTemplate, setActiveTemplate] =
    useState<StandingsTemplateConfig>(initialTemplates[0]);
  const [viewMode] = useState<"poster" | "table">(initialView);

  const [exportFormat, setExportFormat] = useState<"png" | "jpg" | "transparent">("png");
  const [exporting, setExporting] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const zoom = 0.35;
  const [pageIndex, setPageIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const plan = buildCompositionPlan(activeTemplate, standings);
  const previewW = activeTemplate.overlayImage ? 1122 : plan.dimensions.width;
  const previewH = activeTemplate.overlayImage ? 1402 : plan.dimensions.height;

  const handleExport = async () => {
    if (!posterRef.current) return;
    setExporting(true);
    try {
      const slug = activeTemplate.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      if (exportFormat === "jpg") {
        const dataUrl = await toJpeg(posterRef.current, {
          pixelRatio: 2,
          quality: 0.95,
          cacheBust: true,
        });
        const link = document.createElement("a");
        link.download = `${slug}-standings.jpg`;
        link.href = dataUrl;
        link.click();
      } else {
        const dataUrl = await toPng(posterRef.current, {
          pixelRatio: 2,
          cacheBust: true,
          backgroundColor: exportFormat === "transparent" ? "transparent" : undefined,
        });
        const link = document.createElement("a");
        link.download = `${slug}-${exportFormat === "transparent" ? "overlay" : "standings"}.png`;
        link.href = dataUrl;
        link.click();
      }
    } finally {
      setExporting(false);
    }
  };

  const readFileAsDataUrl = (file: File, cb: (url: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") cb(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Zero-scroll Overall Standings Table (unchanged clean behavior)
  if (viewMode === "table") {
    return (
      <div className="rounded-[28px] border border-purple-200/75 bg-white/85 backdrop-blur-2xl shadow-[0_18px_45px_-14px_rgba(124,58,237,0.14)] overflow-hidden">
        <div className="grid grid-cols-[36px_1fr_54px_64px_56px] md:grid-cols-[54px_1fr_64px_64px_92px_84px_92px] items-center border-b border-purple-200/75 bg-purple-50/70 px-3.5 sm:px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <div>#</div>
          <div>Team</div>
          <div className="text-right">MP/W</div>
          <div className="text-right md:hidden">P / K</div>
          <div className="hidden md:block text-right">WWCD</div>
          <div className="hidden md:block text-right">Place Pts</div>
          <div className="hidden md:block text-right">Kills</div>
          <div className="text-right">Total</div>
        </div>

        <div className="divide-y divide-purple-100">
          {standings.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-slate-500">
              No published matches yet. Approve and publish a match in the Result Processor to populate standings.
            </div>
          ) : (
            standings.map((row) => (
              <div
                key={row.teamName}
                className="grid grid-cols-[36px_1fr_54px_64px_56px] md:grid-cols-[54px_1fr_64px_64px_92px_84px_92px] items-center px-3.5 sm:px-5 py-3.5 text-sm hover:bg-purple-50/40 transition-colors"
              >
                <div className="font-mono font-bold text-slate-900">
                  {row.rank <= 3 ? (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-purple-100 text-[#6D28D9] text-xs">
                      {row.rank}
                    </span>
                  ) : (
                    row.rank
                  )}
                </div>
                <div className="font-semibold text-slate-900 truncate pr-2">
                  {row.teamName}
                </div>
                <div className="text-right font-mono text-xs sm:text-sm text-slate-600">
                  {row.matchesPlayed}
                  <span className="md:hidden text-emerald-700">
                    /{row.chickenDinners}
                  </span>
                </div>
                <div className="text-right font-mono text-xs text-slate-600 md:hidden">
                  {row.placementPoints}/{row.totalKills}
                </div>
                <div className="hidden md:block text-right font-mono text-emerald-700 font-semibold">
                  {row.chickenDinners}
                </div>
                <div className="hidden md:block text-right font-mono text-slate-700">
                  {row.placementPoints}
                </div>
                <div className="hidden md:block text-right font-mono text-slate-700">
                  {row.totalKills}
                </div>
                <div className="text-right font-mono font-bold text-[#6D28D9] text-base">
                  {row.totalPoints}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Template Selector & Customization Card */}
      <div className="rounded-[28px] border border-purple-200/75 bg-white/85 p-5 backdrop-blur-2xl shadow-[0_18px_45px_-14px_rgba(124,58,237,0.14)] space-y-3.5">
        {errorMsg && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        {/* Template Pills + Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {templates.map((tpl) => {
              const isSelected = tpl.id === activeTemplate.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setActiveTemplate(tpl);
                    setPageIndex(0);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    isSelected
                      ? "bg-[#7C3AED] border-[#7C3AED] text-white shadow-sm"
                      : "bg-purple-50/70 border-purple-200/80 text-slate-700 hover:border-purple-400"
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{tpl.name}</span>
                </button>
              );
            })}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditing((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium shadow-sm active:scale-95 transition-all ${
                isEditing
                  ? "bg-emerald-600 border-emerald-600 text-white"
                  : "border-purple-200 bg-white text-[#6D28D9] hover:bg-purple-50"
              }`}
            >
              {isEditing ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Done Editing
                </>
              ) : (
                <>
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Edit Template
                </>
              )}
            </button>
          </div>
        </div>

        {isEditing && (
          <p className="text-[11px] font-medium text-[#6D28D9]">
            Click any text directly on the poster below to edit it, then click Done Editing.
          </p>
        )}
      </div>

      {/* Scaled Broadcast Poster Preview (zero horizontal slide) */}
      <div className="w-full overflow-hidden flex justify-center">
        <div
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: "top center",
            width: `${previewW}px`,
            minWidth: `${previewW}px`,
            marginBottom: `${(zoom - 1) * previewH}px`,
          }}
          className="transition-transform duration-200 ease-out"
        >
          <StandingsPoster
            ref={posterRef}
            template={activeTemplate}
            standings={standings}
            tournamentName={tournamentName}
            publishedMatchesCount={publishedMatchesCount}
            matchRangeLabel={matchRangeLabel}
            pageIndex={pageIndex}
            transparentOverlay={exportFormat === "transparent"}
            isEditing={isEditing}
            onUpdateTemplate={setActiveTemplate}
          />
        </div>
      </div>

      {/* Multi-Format Export Footer */}
      <div className="space-y-3">
        <div className="flex justify-center gap-2">
          {(
            [
              ["png", "High-Res PNG"],
              ["jpg", "JPG"],
              ["transparent", "Transparent Overlay"],
            ] as const
          ).map(([fmt, label]) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setExportFormat(fmt)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold border transition-colors ${
                exportFormat === fmt
                  ? "bg-[#7C3AED] border-[#7C3AED] text-white"
                  : "bg-white border-purple-200 text-slate-600 hover:border-purple-400"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={exporting}
          className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] px-8 py-4 text-base font-semibold tracking-tight text-white shadow-[0_14px_34px_-6px_rgba(124,58,237,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)] ring-1 ring-purple-500/30 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-6px_rgba(124,58,237,0.68)] active:scale-[0.97] disabled:opacity-50"
        >
          <Download className="h-5 w-5" />
          {exporting
            ? "Exporting..."
            : exportFormat === "jpg"
            ? "Download JPG"
            : exportFormat === "transparent"
            ? "Download Transparent Overlay PNG"
            : "Download PNG"}
        </button>
      </div>

      {/* Bottom-Right Black Home Text Link */}
      <Link
        href="/"
        className="fixed bottom-4 right-5 z-50 inline-flex items-center gap-1 text-xs font-semibold text-slate-950 transition-opacity hover:opacity-70"
      >
        Home
        <ArrowRight className="h-3 w-3" />
      </Link>
    </div>
  );
}
