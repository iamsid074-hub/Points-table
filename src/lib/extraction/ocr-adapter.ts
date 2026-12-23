import type { ExtractionStatus } from "@/lib/types";

export interface OcrExtractedPlayerRow {
  ocrPlayerIgn: string | null;
  /** Must remain null when unreadable or absent — NEVER default to 0 */
  eliminations: number | null;
  squadPlacement: number | null;
  damage: number | null;
  assists: number | null;
  survivalSeconds: number | null;
  confidence: number | null;
  rawText: string | null;
  isUnreadable: boolean;
  metadata: Record<string, string | number | null>;
}

export interface OcrAdapterResult {
  status: ExtractionStatus;
  provider: string;
  notes: string;
  rows: OcrExtractedPlayerRow[];
  rawResponse: unknown;
}

export function getConfiguredOcrProvider(): {
  configured: boolean;
  name: string | null;
} {
  if (process.env.GEMINI_API_KEY?.trim()) {
    return { configured: true, name: "gemini-vision" };
  }
  if (process.env.OPENAI_API_KEY?.trim()) {
    return { configured: true, name: "openai-vision" };
  }
  return { configured: false, name: null };
}

const EXTRACTION_SYSTEM_PROMPT = `You are an esports match result screenshot extractor.
Extract ONLY values that are clearly visible in the screenshot.
Rules:
- Return strict JSON: { "matchMetadata": { "map": string|null, "mode": string|null }, "rows": [ { "playerIgn": string|null, "eliminations": number|null, "squadPlacement": number|null, "damage": number|null, "assists": number|null, "survivalSeconds": number|null, "confidence": number|null, "rawText": string|null, "isUnreadable": boolean } ] }
- NEVER invent values that are absent or unreadable.
- If eliminations are unreadable or missing, return null (NOT 0). Return 0 ONLY when the screenshot visibly shows 0.`;

/**
 * Honest OCR & Vision adapter.
 * When no API key is configured, it explicitly reports `needs_provider`
 * and NEVER fabricates extracted player stats.
 */
export async function extractMatchScreenshot(params: {
  buffer: Buffer;
  mimeType: string;
  filename: string;
}): Promise<OcrAdapterResult> {
  const provider = getConfiguredOcrProvider();

  if (!provider.configured || !provider.name) {
    return {
      status: "needs_provider",
      provider: "none",
      notes:
        "No external OCR/Vision API key is configured (set GEMINI_API_KEY or OPENAI_API_KEY). Original screenshot was securely saved in private storage without inventing extracted values. Use Manual Entry or load the labeled Demo Fixture to complete the acceptance test.",
      rows: [],
      rawResponse: null,
    };
  }

  const base64 = params.buffer.toString("base64");

  try {
    if (provider.name === "gemini-vision") {
      const apiKey = process.env.GEMINI_API_KEY!.trim();
      const resp = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
        {
          method: "POST",
          signal: AbortSignal.timeout(45000),
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: EXTRACTION_SYSTEM_PROMPT },
                  {
                    inlineData: {
                      mimeType: params.mimeType,
                      data: base64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!resp.ok) {
        return {
          status: "failed",
          provider: "gemini-vision",
          notes: `Gemini Vision API returned HTTP ${resp.status}. Source screenshot preserved; retry or enter rows manually.`,
          rows: [],
          rawResponse: { status: resp.status },
        };
      }

      const json = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
      const parsed = JSON.parse(text) as {
        matchMetadata?: Record<string, string | number | null>;
        rows?: Array<Record<string, unknown>>;
      };
      const rows = normalizeExtractedRows(parsed.rows ?? [], parsed.matchMetadata ?? {});

      return {
        status: rows.length > 0 ? "extracted" : "manual_review_required",
        provider: "gemini-vision",
        notes: `Extracted ${rows.length} player row(s) from ${params.filename} via Gemini Vision.`,
        rows,
        rawResponse: parsed,
      };
    }

    // OpenAI Vision adapter
    const apiKey = process.env.OPENAI_API_KEY!.trim();
    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: `Extract match results from screenshot: ${params.filename}` },
              {
                type: "image_url",
                image_url: { url: `data:${params.mimeType};base64,${base64}` },
              },
            ],
          },
        ],
      }),
    });

    if (!resp.ok) {
      return {
        status: "failed",
        provider: "openai-vision",
        notes: `OpenAI Vision API returned HTTP ${resp.status}. Source screenshot preserved; retry or enter rows manually.`,
        rows: [],
        rawResponse: { status: resp.status },
      };
    }

    const json = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = json.choices?.[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(text) as {
      matchMetadata?: Record<string, string | number | null>;
      rows?: Array<Record<string, unknown>>;
    };
    const rows = normalizeExtractedRows(parsed.rows ?? [], parsed.matchMetadata ?? {});

    return {
      status: rows.length > 0 ? "extracted" : "manual_review_required",
      provider: "openai-vision",
      notes: `Extracted ${rows.length} player row(s) from ${params.filename} via OpenAI Vision.`,
      rows,
      rawResponse: parsed,
    };
  } catch (err) {
    return {
      status: "failed",
      provider: provider.name,
      notes: `Vision extraction error: ${
        err instanceof Error ? err.message : "Unknown error"
      }. Screenshot preserved in private storage.`,
      rows: [],
      rawResponse: null,
    };
  }
}

function toNullableNonNegInt(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.floor(n);
}

function normalizeExtractedRows(
  rawRows: Array<Record<string, unknown>>,
  matchMetadata: Record<string, string | number | null>
): OcrExtractedPlayerRow[] {
  return rawRows.map((r) => ({
    ocrPlayerIgn:
      typeof r.playerIgn === "string" && r.playerIgn.trim()
        ? r.playerIgn.trim()
        : null,
    eliminations: toNullableNonNegInt(r.eliminations),
    squadPlacement: toNullableNonNegInt(r.squadPlacement),
    damage: toNullableNonNegInt(r.damage),
    assists: toNullableNonNegInt(r.assists),
    survivalSeconds: toNullableNonNegInt(r.survivalSeconds),
    confidence:
      typeof r.confidence === "number" && Number.isFinite(r.confidence)
        ? Math.max(0, Math.min(1, r.confidence))
        : null,
    rawText: typeof r.rawText === "string" ? r.rawText : null,
    isUnreadable: Boolean(r.isUnreadable),
    metadata: matchMetadata,
  }));
}

async function callVisionJson(params: {
  prompt: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<{ ok: boolean; provider: string; data?: Record<string, unknown>; error?: string }> {
  const provider = getConfiguredOcrProvider();
  if (!provider.configured || !provider.name) {
    return { ok: false, provider: "none", error: "No OCR API key configured" };
  }
  const base64 = params.buffer.toString("base64");

  if (provider.name === "gemini-vision") {
    const apiKey = process.env.GEMINI_API_KEY!.trim();
    const resp = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        signal: AbortSignal.timeout(45000),
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: params.prompt },
                { inlineData: { mimeType: params.mimeType, data: base64 } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            responseMimeType: "application/json",
          },
        }),
      }
    );
    if (!resp.ok) {
      return { ok: false, provider: "gemini-vision", error: `HTTP ${resp.status}` };
    }
    const json = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    return { ok: true, provider: "gemini-vision", data: JSON.parse(text) };
  }

  const apiKey = process.env.OPENAI_API_KEY!.trim();
  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: params.prompt },
        {
          role: "user",
          content: [
            { type: "text", text: "Extract structured rows from this image." },
            {
              type: "image_url",
              image_url: { url: `data:${params.mimeType};base64,${base64}` },
            },
          ],
        },
      ],
    }),
  });
  if (!resp.ok) {
    return { ok: false, provider: "openai-vision", error: `HTTP ${resp.status}` };
  }
  const json = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content ?? "{}";
  return { ok: true, provider: "openai-vision", data: JSON.parse(text) };
}

export async function extractSlotAllocationImage(params: {
  buffer: Buffer;
  mimeType: string;
  filename: string;
}): Promise<{
  status: ExtractionStatus;
  provider: string;
  notes: string;
  rows: Array<{
    slotNumber: number | null;
    teamName: string;
    teamLogoUrl: string | null;
    groupLabel: string | null;
  }>;
  rawPreview: unknown;
}> {
  const provider = getConfiguredOcrProvider();
  if (!provider.configured) {
    return {
      status: "needs_provider",
      provider: "none",
      notes:
        "Image slot sheet saved in private storage. Connect GEMINI_API_KEY or OPENAI_API_KEY in .env.local for automated image OCR, or upload CSV/XLSX (or click Add Row).",
      rows: [],
      rawPreview: null,
    };
  }

  try {
    const res = await callVisionJson({
      prompt: `Extract esports slot allocations from this image. Return JSON: { "rows": [ { "slotNumber": number|null, "teamName": string, "groupLabel": string|null } ] }. Never invent teams.`,
      buffer: params.buffer,
      mimeType: params.mimeType,
    });
    if (!res.ok || !res.data) {
      return {
        status: "failed",
        provider: res.provider,
        notes: `Vision OCR error (${res.error}). Source image preserved.`,
        rows: [],
        rawPreview: null,
      };
    }
    const rawRows = Array.isArray(res.data.rows) ? res.data.rows : [];
    const rows = rawRows.map((r: Record<string, unknown>) => ({
      slotNumber: toNullableNonNegInt(r.slotNumber),
      teamName: typeof r.teamName === "string" ? r.teamName.trim() : "",
      teamLogoUrl: null,
      groupLabel:
        typeof r.groupLabel === "string" && r.groupLabel.trim()
          ? r.groupLabel.trim()
          : null,
    }));
    return {
      status: rows.length > 0 ? "extracted" : "manual_review_required",
      provider: res.provider,
      notes: `Extracted ${rows.length} slot(s) from ${params.filename} via ${res.provider}.`,
      rows,
      rawPreview: res.data,
    };
  } catch (err) {
    return {
      status: "failed",
      provider: provider.name ?? "none",
      notes: `Vision OCR error: ${err instanceof Error ? err.message : "Unknown error"}`,
      rows: [],
      rawPreview: null,
    };
  }
}

export async function extractAttendanceImage(params: {
  buffer: Buffer;
  mimeType: string;
  filename: string;
}): Promise<{
  status: ExtractionStatus;
  provider: string;
  notes: string;
  rows: Array<{
    slotNumber: number | null;
    playerIgn: string;
    externalPlayerId: string | null;
    isSubstitute: boolean;
  }>;
  rawPreview: unknown;
}> {
  const provider = getConfiguredOcrProvider();
  if (!provider.configured) {
    return {
      status: "needs_provider",
      provider: "none",
      notes:
        "Image attendance sheet saved in private storage. Connect GEMINI_API_KEY or OPENAI_API_KEY in .env.local for automated image OCR, or upload CSV/XLSX.",
      rows: [],
      rawPreview: null,
    };
  }

  try {
    const res = await callVisionJson({
      prompt: `Extract esports player attendance from this image. Return JSON: { "rows": [ { "slotNumber": number|null, "playerIgn": string, "externalPlayerId": string|null, "isSubstitute": boolean } ] }. Never invent players.`,
      buffer: params.buffer,
      mimeType: params.mimeType,
    });
    if (!res.ok || !res.data) {
      return {
        status: "failed",
        provider: res.provider,
        notes: `Vision OCR error (${res.error}). Source image preserved.`,
        rows: [],
        rawPreview: null,
      };
    }
    const rawRows = Array.isArray(res.data.rows) ? res.data.rows : [];
    const rows = rawRows.map((r: Record<string, unknown>) => ({
      slotNumber: toNullableNonNegInt(r.slotNumber),
      playerIgn: typeof r.playerIgn === "string" ? r.playerIgn.trim() : "",
      externalPlayerId:
        typeof r.externalPlayerId === "string" && r.externalPlayerId.trim()
          ? r.externalPlayerId.trim()
          : null,
      isSubstitute: Boolean(r.isSubstitute),
    }));
    return {
      status: rows.length > 0 ? "extracted" : "manual_review_required",
      provider: res.provider,
      notes: `Extracted ${rows.length} player(s) from ${params.filename} via ${res.provider}.`,
      rows,
      rawPreview: res.data,
    };
  } catch (err) {
    return {
      status: "failed",
      provider: provider.name ?? "none",
      notes: `Vision OCR error: ${err instanceof Error ? err.message : "Unknown error"}`,
      rows: [],
      rawPreview: null,
    };
  }
}
