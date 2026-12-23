"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { Check, CheckCircle2, AlertTriangle, XCircle, ChevronLeft } from "lucide-react";
import type { MatchWorkspacePayload } from "@/lib/types";
import { Step1SlotAllocation } from "@/components/processor/Step1SlotAllocation";
import { Step2Attendance } from "@/components/processor/Step2Attendance";
import { Step3MatchResults } from "@/components/processor/Step3MatchResults";
import { Step4Reconciliation } from "@/components/processor/Step4Reconciliation";
import { Step5FinalReview } from "@/components/processor/Step5FinalReview";

const STEP_PATH = [
  { id: 1, label: "Slots" },
  { id: 2, label: "Attendance" },
  { id: 3, label: "Results" },
  { id: 4, label: "Reconcile" },
  { id: 5, label: "Publish" },
] as const;

export function MatchProcessorClient({
  initialWorkspace,
}: {
  initialWorkspace: MatchWorkspacePayload;
}) {
  const [workspace, setWorkspace] =
    useState<MatchWorkspacePayload>(initialWorkspace);
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4 | 5>(
    initialWorkspace.match.currentStep
  );
  const [toast, setToast] = useState<{
    message: string;
    tone: "ok" | "warn" | "bad";
  } | null>(null);
  const [backNav, setBackNav] = useState<{ href: string; label: string }>({
    href: "/",
    label: "Home",
  });

  useEffect(() => {
    if (typeof document !== "undefined" && document.referrer) {
      try {
        const refPath = new URL(document.referrer).pathname;
        if (refPath.startsWith("/history")) {
          setBackNav({ href: "/history", label: "PT History" });
        } else if (refPath.startsWith("/standings")) {
          setBackNav({ href: "/standings", label: "Standings" });
        } else if (refPath.startsWith("/matches/")) {
          setBackNav({ href: refPath, label: "Leaderboard" });
        }
      } catch {
        // Keep default Home
      }
    }
  }, []);

  const notify = useCallback(
    (message: string, tone: "ok" | "warn" | "bad" = "ok") => {
      setToast({ message, tone });
      setTimeout(() => {
        setToast((curr) => (curr?.message === message ? null : curr));
      }, 4500);
    },
    []
  );

  const persistStep = async (step: 1 | 2 | 3 | 4 | 5) => {
    setActiveStep(step);
    if (workspace.match.status === "published") return;
    try {
      await fetch(`/api/matches/${workspace.match.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentStep: step }),
      });
    } catch {
      // Non-fatal navigation sync
    }
  };

  const handleSaveDraft = async () => {
    if (workspace.match.status === "published") return;
    try {
      const res = await fetch(`/api/matches/${workspace.match.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentStep: activeStep, status: "draft" }),
      });
      if (!res.ok) throw new Error("Failed to save draft");
      notify("Draft progress saved.", "ok");
    } catch {
      notify("Could not save draft.", "bad");
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur ${toast.tone === "ok"
            ? "bg-white/95 border-ok/40 text-emerald-800"
            : toast.tone === "warn"
              ? "bg-white/95 border-warn/40 text-amber-800"
              : "bg-white/95 border-bad/40 text-red-700"
            }`}
        >
          {toast.tone === "ok" && <CheckCircle2 className="h-4 w-4 text-ok" />}
          {toast.tone === "warn" && (
            <AlertTriangle className="h-4 w-4 text-warn" />
          )}
          {toast.tone === "bad" && <XCircle className="h-4 w-4 text-bad" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top-Left Corner iOS Back Link + Top-Right Bold Title */}
      <Link
        href={backNav.href}
        className="fixed top-3 left-3 z-40 inline-flex items-center gap-0.5 text-[13px] font-medium text-[#007AFF] transition-all duration-150 hover:opacity-75 active:scale-95"
      >
        <ChevronLeft className="h-4 w-4 stroke-[2.25]" />
        <span>{backNav.label}</span>
      </Link>

      <div className="!-mt-3 space-y-4 px-1">
        <div className="flex justify-end">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 text-right truncate">
            {workspace.match.title}
          </h1>
        </div>

        <div className="relative mx-auto max-w-2xl rounded-3xl border border-purple-200/75 bg-white/80 px-3 py-4 backdrop-blur-xl shadow-[0_12px_32px_-12px_rgba(124,58,237,0.16)]">
          {/* Continuous evenly-aligned track behind circles */}
          <div className="pointer-events-none absolute top-8 left-[10%] right-[10%] h-[2px] rounded-full bg-purple-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] transition-all duration-300 ease-out"
              style={{ width: `${((activeStep - 1) / (STEP_PATH.length - 1)) * 100}%` }}
            />
          </div>

          <div className="relative z-10 grid grid-cols-5">
            {STEP_PATH.map((step) => {
              const isActive = step.id === activeStep;
              const isDone =
                (step.id === 1 && workspace.slotAllocations.length > 0) ||
                (step.id === 2 && workspace.attendanceRecords.length > 0) ||
                (step.id === 3 && workspace.extractedResults.length > 0) ||
                (step.id === 4 &&
                  workspace.extractedResults.length > 0 &&
                  workspace.blockingIssues.length === 0) ||
                (step.id === 5 && workspace.match.status === "published");

              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => void persistStep(step.id)}
                  className="group flex flex-col items-center gap-1.5 focus:outline-none"
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition-all duration-200 ease-out active:scale-90 ${isActive
                      ? "bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] text-white shadow-[0_8px_20px_-4px_rgba(124,58,237,0.6),inset_0_1px_1px_rgba(255,255,255,0.35)] scale-110"
                      : isDone
                        ? "bg-purple-100 text-[#6D28D9] ring-2 ring-white shadow-sm"
                        : "bg-white text-slate-400 ring-1 ring-black group-hover:ring-purple-400 group-hover:text-purple-700"
                      }`}
                  >
                    {isDone && !isActive ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    ) : (
                      step.id
                    )}
                  </span>
                  <span
                    className={`text-[11px] tracking-tight transition-colors ${isActive
                      ? "text-[#6D28D9] font-semibold"
                      : isDone
                        ? "text-slate-700 font-medium"
                        : "text-slate-400 font-medium"
                      }`}
                  >
                    {step.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active step panel */}
      {activeStep === 1 && (
        <Step1SlotAllocation
          workspace={workspace}
          onWorkspaceUpdate={setWorkspace}
          onNext={() => void persistStep(2)}
          notify={notify}
        />
      )}
      {activeStep === 2 && (
        <Step2Attendance
          workspace={workspace}
          onWorkspaceUpdate={setWorkspace}
          onNext={() => void persistStep(3)}
          notify={notify}
        />
      )}
      {activeStep === 3 && (
        <Step3MatchResults
          workspace={workspace}
          onWorkspaceUpdate={setWorkspace}
          onNext={() => void persistStep(4)}
          notify={notify}
        />
      )}
      {activeStep === 4 && (
        <Step4Reconciliation
          workspace={workspace}
          onWorkspaceUpdate={setWorkspace}
          onNext={() => void persistStep(5)}
          notify={notify}
        />
      )}
      {activeStep === 5 && (
        <Step5FinalReview
          workspace={workspace}
          onWorkspaceUpdate={setWorkspace}
          onSaveDraft={() => void handleSaveDraft()}
          notify={notify}
        />
      )}
    </div>
  );
}
