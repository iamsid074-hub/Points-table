"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  History,
  Home,
  User,
  Sliders,
  Save,
  CheckCircle2,
  Camera,
  X,
  ImagePlus,
  Pencil,
} from "lucide-react";
import { CreateMatchButton } from "@/components/CreateMatchButton";
import type { Tournament } from "@/lib/types";

interface OrganizerProfile {
  name: string;
  role: string;
  avatarDataUrl: string | null;
}

const PROFILE_STORAGE_KEY = "pointstable_organizer_profile";

export function HomeClient({
  tournament,
  totalMatches,
  publishedMatches,
}: {
  tournament: Tournament | undefined;
  totalMatches: number;
  publishedMatches: number;
}) {
  const [tab, setTab] = useState<"home" | "profile">("home");
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // User "About you" profile state (persisted in localStorage)
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [userName, setUserName] = useState("Organizer");
  const [userRole, setUserRole] = useState("Tournament Admin");
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("pt_user_profile");
      if (saved) {
        const parsed = JSON.parse(saved) as {
          name?: string;
          role?: string;
          avatar?: string | null;
        };
        if (parsed.name) setUserName(parsed.name);
        if (parsed.role) setUserRole(parsed.role);
        if (parsed.avatar) setUserAvatar(parsed.avatar);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const persistProfile = (next: {
    name: string;
    role: string;
    avatar: string | null;
  }) => {
    try {
      localStorage.setItem("pt_user_profile", JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const handlePhotoUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      setUserAvatar(dataUrl);
      persistProfile({ name: userName, role: userRole, avatar: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const [pointsPerKill, setPointsPerKill] = useState(
    String(tournament?.scoringRule.pointsPerKill ?? 1)
  );
  const [firstPlacePts, setFirstPlacePts] = useState(
    String(tournament?.scoringRule.placementPoints["1"] ?? 10)
  );
  const [minRoster, setMinRoster] = useState(
    String(tournament?.minRosterSize ?? 1)
  );
  const [maxRoster, setMaxRoster] = useState(
    String(tournament?.maxRosterSize ?? 6)
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournament) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      const res = await fetch("/api/tournaments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournamentId: tournament.id,
          pointsPerKill: Number(pointsPerKill),
          firstPlacePoints: Number(firstPlacePts),
          minRosterSize: Number.parseInt(minRoster, 10),
          maxRosterSize: Number.parseInt(maxRoster, 10),
        }),
      });
      if (res.ok) {
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center">
      {/* Top Apple-style Smooth Segmented Switcher */}
      <div className="relative mt-1 inline-grid w-[230px] grid-cols-2 rounded-full border border-purple-200/80 bg-white/80 p-1 backdrop-blur-xl shadow-[0_8px_24px_-8px_rgba(124,58,237,0.2)]">
        <span
          aria-hidden="true"
          style={{
            transitionTimingFunction: "cubic-bezier(0.34, 1.25, 0.64, 1)",
          }}
          className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] shadow-[0_6px_16px_-3px_rgba(124,58,237,0.55),inset_0_1px_0_rgba(255,255,255,0.3)] transition-transform duration-300 ${tab === "profile" ? "translate-x-full" : "translate-x-0"
            }`}
        />

        <button
          type="button"
          onClick={() => setTab("home")}
          className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-colors duration-200 ${tab === "home"
            ? "text-white"
            : "text-slate-600 hover:text-purple-900"
            }`}
        >
          <Home className="h-3.5 w-3.5" />
          Home
        </button>

        <button
          type="button"
          onClick={() => setTab("profile")}
          className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-colors duration-200 ${tab === "profile"
            ? "text-white"
            : "text-slate-600 hover:text-purple-900"
            }`}
        >
          <User className="h-3.5 w-3.5" />
          Profile
        </button>
      </div>

      {/* Smooth Switching Content Area */}
      {tab === "home" ? (
        <div
          key="home-tab"
          className="flex flex-1 w-full items-center justify-center py-8"
        >
          <div className="flex w-full max-w-[300px] flex-col items-center gap-5 animate-fluid-glass">
            {tournament ? (
              <CreateMatchButton
                tournamentId={tournament.id}
                label="Create Points Table"
                className="group inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] px-7 py-4 text-base font-semibold tracking-tight text-white shadow-[0_14px_34px_-6px_rgba(124,58,237,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)] border border-purple-200/80 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-6px_rgba(124,58,237,0.68),inset_0_1px_1px_rgba(255,255,255,0.45)] active:translate-y-0 active:scale-[0.96]"
              />
            ) : null}

            <Link
              href="/history"
              prefetch={true}
              className="group inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-white/90 px-7 py-4 text-base font-semibold tracking-tight text-[#6D28D9] shadow-[0_12px_30px_-8px_rgba(0,0,0,0.12)] border border-purple-200/80 backdrop-blur-md transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-purple-50/70 active:translate-y-0 active:scale-[0.96]"
            >
              <History className="h-4 w-4 text-[#7C3AED] transition-transform duration-200 group-hover:scale-110" />
              PT History
            </Link>
          </div>
        </div>
      ) : (
        <div
          key="profile-tab"
          className="w-full max-w-2xl py-6 space-y-5 animate-fluid-glass"
        >
          {/* User Profile Card + "About you" button */}
          <div className="rounded-[28px] border border-purple-200/75 bg-white/85 p-6 backdrop-blur-2xl shadow-[0_20px_50px_-14px_rgba(124,58,237,0.18)] space-y-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                {userAvatar ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={userAvatar}
                    alt={userName}
                    className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-purple-300 shadow-[0_10px_24px_-4px_rgba(124,58,237,0.35)]"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] text-white shadow-[0_10px_24px_-4px_rgba(124,58,237,0.55)]">
                    <User className="h-7 w-7" />
                  </div>
                )}

                <div className="min-w-0">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900 truncate">
                    {userName}
                  </h2>
                  <p className="text-xs font-medium text-[#6D28D9] mt-0.5 truncate">
                    {userRole}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setAboutOpen((v) => !v)}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_8px_20px_-4px_rgba(124,58,237,0.5),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all duration-150 hover:-translate-y-0.5 active:scale-95"
                >
                  About you
                </button>
              </div>
            </div>

            {aboutOpen && (
              <div className="rounded-2xl border border-purple-200/70 bg-purple-50/50 p-4 space-y-3.5 animate-fluid-glass">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Name
                    </label>
                    <input
                      type="text"
                      value={userName}
                      onChange={(e) => {
                        const v = e.target.value;
                        setUserName(v);
                        persistProfile({ name: v, role: userRole, avatar: userAvatar });
                      }}
                      placeholder="Your name"
                      className="control-input rounded-full py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Role
                    </label>
                    <input
                      type="text"
                      value={userRole}
                      onChange={(e) => {
                        const v = e.target.value;
                        setUserRole(v);
                        persistProfile({ name: userName, role: v, avatar: userAvatar });
                      }}
                      placeholder="e.g. Tournament Admin, Referee"
                      className="control-input rounded-full py-2"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handlePhotoUpload(f);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-white px-3.5 py-1.5 text-xs font-medium text-[#6D28D9] hover:bg-purple-50 active:scale-95 transition-all"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      {userAvatar ? "Change Photo" : "Add Photo (Optional)"}
                    </button>
                    {userAvatar && (
                      <button
                        type="button"
                        onClick={() => {
                          setUserAvatar(null);
                          persistProfile({ name: userName, role: userRole, avatar: null });
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 active:scale-95 transition-all"
                      >
                        <X className="h-3 w-3" />
                        Default
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setAboutOpen(false)}
                    className="rounded-full bg-[#7C3AED] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#6D28D9] active:scale-95 transition-all"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-2xl bg-purple-50/70 border border-purple-100 px-5 py-2.5 text-center">
                <div className="text-xl font-bold text-slate-900">
                  {totalMatches}
                </div>
                <div className="text-[11px] text-slate-500">Matches</div>
              </div>
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/70 px-5 py-2.5 text-center">
                <div className="text-xl font-bold text-emerald-700">
                  {publishedMatches}
                </div>
                <div className="text-[11px] text-emerald-700">Published</div>
              </div>
            </div>
            </div>

            {/* Scoring & Roster Rules */}
            <form
              onSubmit={(e) => void handleSaveSettings(e)}
              className="rounded-[28px] border border-purple-200/80 bg-white/85 p-6 backdrop-blur-2xl shadow-[0_18px_45px_-14px_rgba(124,58,237,0.14)] space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-[#7C3AED]" />
                  Scoring & Roster Rules
                </h3>
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Saved
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Points Per Kill
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={pointsPerKill}
                    onChange={(e) => setPointsPerKill(e.target.value)}
                    className="control-input rounded-2xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    #1 Placement Points
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={firstPlacePts}
                    onChange={(e) => setFirstPlacePts(e.target.value)}
                    className="control-input rounded-2xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Min Roster Size
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={minRoster}
                    onChange={(e) => setMinRoster(e.target.value)}
                    className="control-input rounded-2xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Max Roster Size
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={maxRoster}
                    onChange={(e) => setMaxRoster(e.target.value)}
                    className="control-input rounded-2xl font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary px-6 py-2.5 text-xs sm:text-sm border border-purple-200/80"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "Saving..." : "Save Settings"}
                </button>
              </div>
            </form>
          </div>
      )}
        </div>
      );
}
