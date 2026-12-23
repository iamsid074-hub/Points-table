"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function IosBackLink({
  defaultHref = "/",
  defaultLabel = "Home",
}: {
  defaultHref?: string;
  defaultLabel?: string;
}) {
  const [backNav, setBackNav] = useState({
    href: defaultHref,
    label: defaultLabel,
  });

  useEffect(() => {
    if (typeof document !== "undefined" && document.referrer) {
      try {
        const refPath = new URL(document.referrer).pathname;
        if (refPath === "/") {
          setBackNav({ href: "/", label: "Home" });
        } else if (refPath.startsWith("/history")) {
          setBackNav({ href: "/history", label: "PT History" });
        } else if (refPath.startsWith("/standings")) {
          setBackNav({ href: "/standings", label: "Standings" });
        } else if (refPath.startsWith("/processor/")) {
          setBackNav({ href: refPath, label: "Processor" });
        } else if (refPath.startsWith("/matches/")) {
          setBackNav({ href: refPath, label: "Leaderboard" });
        }
      } catch {
        // Keep default
      }
    }
  }, [defaultHref, defaultLabel]);

  return (
    <Link
      href={backNav.href}
      className="fixed top-3 left-3 z-40 inline-flex items-center gap-0.5 text-[13px] font-medium text-[#007AFF] transition-all duration-150 hover:opacity-75 active:scale-95"
    >
      <ChevronLeft className="h-4 w-4 stroke-[2.25]" />
      <span>{backNav.label}</span>
    </Link>
  );
}
