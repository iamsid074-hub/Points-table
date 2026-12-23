"use client";

export function getTeamInitials(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return name.slice(0, 3).toUpperCase();
}

export function TeamBadge({
  teamName,
  logoUrl,
  size = 28,
  borderColor,
  bgColor = "rgba(255,255,255,0.1)",
  textColor,
}: {
  teamName: string;
  logoUrl?: string | null;
  size?: number;
  borderColor: string;
  bgColor?: string;
  textColor?: string;
}) {
  if (logoUrl) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={logoUrl}
        alt={teamName}
        style={{ width: size, height: size, borderColor }}
        className="shrink-0 rounded-md object-contain bg-white/10 p-0.5 border"
      />
    );
  }

  return (
    <span
      style={{
        width: size,
        height: size,
        borderColor,
        backgroundColor: bgColor,
        color: textColor,
      }}
      className="inline-flex shrink-0 items-center justify-center rounded-md border text-[10px] font-black tracking-tight"
    >
      {getTeamInitials(teamName)}
    </span>
  );
}
