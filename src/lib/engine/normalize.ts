/**
 * Deterministic player & team name normalization utilities.
 * Handles esports tags, zero-width chars, unicode lookalikes, and spacing.
 */

const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF]/g;
const CLAN_PREFIX_RE = /^(\[[^\]]{1,8}\]|\([^)]{1,8}\))\s*/;
const NON_ALNUM_RE = /[^a-z0-9]/g;

export function normalizeWhitespace(value: string): string {
  return value.replace(ZERO_WIDTH_RE, "").replace(/\s+/g, " ").trim();
}

export function normalizeTeamName(value: string): string {
  return normalizeWhitespace(value).toLowerCase().replace(NON_ALNUM_RE, "");
}

export function normalizePlayerIgn(value: string): string {
  return normalizeWhitespace(value)
    .toLowerCase()
    .replace(/\|/g, "l")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

export function stripClanTag(value: string): string {
  return normalizeWhitespace(value).replace(CLAN_PREFIX_RE, "");
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        curr[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

/**
 * Returns similarity score between 0 and 1.
 * Compares both normalized full string and clan-tag-stripped form.
 */
export function computeIgnSimilarity(rawA: string, rawB: string): number {
  const aFull = normalizePlayerIgn(rawA);
  const bFull = normalizePlayerIgn(rawB);
  if (!aFull || !bFull) return 0;
  if (aFull === bFull) return 1;

  const fullDist = levenshteinDistance(aFull, bFull);
  const fullScore = 1 - fullDist / Math.max(aFull.length, bFull.length);

  const aStripped = normalizePlayerIgn(stripClanTag(rawA));
  const bStripped = normalizePlayerIgn(stripClanTag(rawB));
  let strippedScore = 0;
  if (aStripped && bStripped) {
    const d = levenshteinDistance(aStripped, bStripped);
    strippedScore = 1 - d / Math.max(aStripped.length, bStripped.length);
  }

  return Math.max(0, Math.min(1, Math.max(fullScore, strippedScore * 0.96)));
}
