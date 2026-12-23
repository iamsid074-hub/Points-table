import { CheckCircle2, AlertTriangle, XCircle, Clock, ShieldCheck } from "lucide-react";

type Tone = "ok" | "warn" | "bad" | "accent" | "muted";

const TONE_CLASSES: Record<Tone, string> = {
  ok: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warn: "bg-amber-50 text-amber-700 border-amber-200",
  bad: "bg-red-50 text-red-700 border-red-200",
  accent: "bg-purple-50 text-purple-700 border-purple-200",
  muted: "bg-slate-100 text-slate-700 border-slate-200",
};

export function StatusBadge({
  tone = "muted",
  label,
  icon,
}: {
  tone?: Tone;
  label: string;
  icon?: "ok" | "warn" | "bad" | "clock" | "shield";
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {icon === "ok" && <CheckCircle2 className="h-3 w-3" />}
      {icon === "warn" && <AlertTriangle className="h-3 w-3" />}
      {icon === "bad" && <XCircle className="h-3 w-3" />}
      {icon === "clock" && <Clock className="h-3 w-3" />}
      {icon === "shield" && <ShieldCheck className="h-3 w-3" />}
      {label}
    </span>
  );
}

export function MatchStatusBadge({ status }: { status: string }) {
  switch (status) {
    case "published":
      return <StatusBadge tone="ok" icon="shield" label="Published" />;
    case "approved":
      return <StatusBadge tone="ok" icon="ok" label="Approved" />;
    case "review":
      return <StatusBadge tone="warn" icon="warn" label="Final Review" />;
    case "processing":
      return <StatusBadge tone="accent" icon="clock" label="Processing" />;
    default:
      return <StatusBadge tone="muted" icon="clock" label="Draft" />;
  }
}
