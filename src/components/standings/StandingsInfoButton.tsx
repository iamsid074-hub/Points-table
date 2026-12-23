"use client";

import { useState, useRef, useEffect } from "react";
import { Info } from "lucide-react";

const ABBREVIATIONS = [
  { key: "MP", desc: "Matches Played" },
  { key: "W", desc: "Match Wins" },
  { key: "P", desc: "Placement Points" },
  { key: "K", desc: "Kills" },
];

export function StandingsInfoButton() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Table guide"
        aria-expanded={open}
        className={`flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-all duration-200 active:scale-90 ${
          open
            ? "bg-[#7C3AED] border-[#7C3AED] text-white shadow-[0_8px_22px_-4px_rgba(124,58,237,0.6)]"
            : "bg-white/90 border-purple-200/75 text-[#6D28D9] shadow-sm hover:bg-purple-50"
        }`}
      >
        <Info className="h-4 w-4" />
      </button>

      {/* Apple Frosted-Glass Popover with Spring Open & Close */}
      <div
        style={{
          transitionTimingFunction: open
            ? "cubic-bezier(0.34, 1.38, 0.64, 1)"
            : "cubic-bezier(0.4, 0, 0.2, 1)",
          WebkitBackdropFilter: "blur(24px) saturate(180%)",
          backdropFilter: "blur(24px) saturate(180%)",
        }}
        className={`absolute right-0 top-10 z-50 w-64 origin-top-right rounded-[24px] border border-purple-200/75 bg-white/85 p-4 shadow-[0_24px_60px_-12px_rgba(88,28,135,0.28),inset_0_1px_1px_rgba(255,255,255,1)] transition-all duration-300 will-change-transform ${
          open
            ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
            : "opacity-0 scale-75 -translate-y-2 pointer-events-none"
        }`}
      >
        <div className="space-y-2.5">
          {ABBREVIATIONS.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 text-xs whitespace-nowrap"
            >
              <span className="inline-flex min-w-[36px] justify-center rounded-full bg-purple-100/80 border border-purple-200/75 px-2.5 py-0.5 font-mono font-bold text-[#6D28D9]">
                {item.key}
              </span>
              <span className="font-medium text-slate-800">{item.desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
