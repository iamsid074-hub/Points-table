"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Plus, ArrowLeft } from "lucide-react";

export function CreateMatchButton({
  tournamentId,
  label = "New Match",
  className = "btn-primary text-xs sm:text-sm",
}: {
  tournamentId: string;
  label?: string;
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [mapName, setMapName] = useState("Erangel");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournamentId,
          title: title.trim(),
          mapName: mapName.trim() || "Erangel",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create match");
      setOpen(false);
      setTitle("");
      router.push(`/processor/${data.match.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className}
      >
        <Plus className="h-4 w-4" />
        {label}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 flex items-start justify-center bg-white/70 px-4 pt-[10vh] sm:pt-[14vh] backdrop-blur-2xl animate-fluid-backdrop"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md rounded-[28px] border border-purple-200/80 bg-white/95 p-7 backdrop-blur-2xl shadow-[0_28px_70px_-14px_rgba(109,40,217,0.22),inset_0_1px_1px_rgba(255,255,255,0.95)] ring-1 ring-white space-y-5 animate-fluid-glass"
            >
              <div>
                <h3 className="text-lg font-semibold tracking-tight text-slate-900">
                  Create New Points Table
                </h3>
              </div>

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Match Title
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-2xl border border-purple-200/80 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-all focus:border-[#7C3AED] focus:outline-none focus:ring-4 focus:ring-[#7C3AED]/15"
                    placeholder="e.g. Match 1 — Erangel"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Map Name
                  </label>
                  <input
                    type="text"
                    required
                    value={mapName}
                    onChange={(e) => setMapName(e.target.value)}
                    className="w-full rounded-2xl border border-purple-200/80 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-all focus:border-[#7C3AED] focus:outline-none focus:ring-4 focus:ring-[#7C3AED]/15"
                    placeholder="Erangel / Miramar / Sanhok"
                  />
                </div>
                <div className="flex items-center justify-end pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center rounded-full bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] px-7 py-2.5 text-sm font-semibold text-white shadow-[0_12px_28px_-6px_rgba(124,58,237,0.5),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-6px_rgba(124,58,237,0.62)] active:translate-y-0 active:scale-[0.96] disabled:opacity-50"
                  >
                    {submitting ? "Creating..." : "Create"}
                  </button>
                </div>
              </form>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Back"
                className="absolute bottom-4 left-5 inline-flex items-center justify-center p-1 text-[#007AFF] transition-all duration-150 hover:-translate-x-0.5 hover:opacity-80 active:scale-90"
              >
                <ArrowLeft className="h-5 w-5 stroke-[1.75]" />
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
