import { NextRequest, NextResponse } from "next/server";
import {
  listStandingsTemplates,
  normalizeTemplateConfig,
  saveStandingsTemplate,
  type StandingsTemplateConfig,
} from "@/lib/templates/standings-templates";
import { getConfiguredOcrProvider } from "@/lib/extraction/ocr-adapter";
import type { AspectRatioId, DesignFamilyId } from "@/lib/templates/design-families";

const TEMPLATE_V2_SYSTEM_PROMPT = `You are a senior esports broadcast graphics director (producing championship posters like BGMI India Series, ESL, VCT, and Pro League finals).
Design a genuinely distinct broadcast standings template as strict JSON — NOT just a generic recolored table.
Vary the design family, composition, typography preset, geometric background shapes (diagonal slashes, curved arena arcs, split light beams, cyber hex HUD, tactical chevrons, minimal frames), header placement, and champion treatment.
NEVER output markdown, ONLY valid JSON matching this schema:
{
  "name": string,
  "family": "cinematic_championship" | "professional_broadcast" | "futuristic_cyber_arena" | "minimal_elite" | "tactical_warfare" | "live_sports_graphics",
  "composition": "auto" | "full_width_table" | "split_20_teams" | "champion_spotlight" | "top3_podium" | "compact_broadcast" | "match_by_match" | "stats_rich" | "mobile_vertical" | "social_announcement",
  "tagline": string,
  "titleTop": string,
  "titleMain": string,
  "subtitle": string,
  "footerBadge": string,
  "footerSub": string,
  "sideWatermark": string,
  "palette": {
    "bgPrimary": hex,
    "bgSecondary": hex,
    "glowColor": hex,
    "shapePrimary": hex (bold geometric accent shape color),
    "shapeSecondary": hex (secondary geometric shape color),
    "headerBg": hex or rgba,
    "headerText": hex (high contrast on headerBg),
    "rowBg": hex or rgba,
    "rowAltBg": hex or rgba,
    "rank1Bg": hex (standout #1 champion row),
    "rank1Text": hex (high contrast on rank1Bg),
    "rank1BadgeBg": hex (gold #F59E0B),
    "rank2BadgeBg": hex (silver #CBD5E1),
    "rank3BadgeBg": hex (bronze #D97706),
    "accentColor": hex,
    "totalColBg": rgba or hex,
    "totalColText": hex,
    "borderColor": rgba or hex,
    "textPrimary": hex (high contrast on rowBg/rowAltBg),
    "textMuted": hex
  },
  "typography": {
    "preset": "condensed-broadcast" | "editorial-serif" | "cyber-geometric" | "swiss-minimal" | "tactical-stencil" | "sports-sans",
    "uppercaseHeaders": boolean,
    "italicDisplay": boolean
  },
  "background": {
    "pattern": "diagonal-slashes" | "curved-arc-grid" | "split-light-beams" | "tactical-chevrons" | "cyber-hex-hud" | "minimal-frames",
    "decorativeIntensity": number (45 to 95),
    "showNoiseGrain": boolean
  },
  "header": {
    "position": "top" | "left-rail" | "compact-bar",
    "showMatchProgress": boolean
  },
  "championTreatment": "spotlight-card" | "podium-3" | "gold-row" | "minimal-badge",
  "layout": {
    "skewRows": boolean,
    "uppercaseHeaders": boolean,
    "showCrownOnWwcd": boolean,
    "badgeStyle": "shield" | "pill" | "minimal",
    "bgPattern": string
  }
}
CRITICAL: Never invent or alter tournament scores. Always ensure high readability (e.g. dark text on light cream rows, crisp light text on dark rows).`;

export async function POST(req: NextRequest) {
  const provider = getConfiguredOcrProvider();
  const geminiKey =
    provider.configured && provider.name === "gemini-vision"
      ? process.env.GEMINI_API_KEY?.trim()
      : undefined;
  const opencodeKey = process.env.OPENCODE_API_KEY?.trim();
  const opencodeBase =
    process.env.OPENCODE_BASE_URL?.trim() || "https://opencode.ai/zen/v1";

  if (!geminiKey && !opencodeKey) {
    return NextResponse.json(
      {
        error:
          "Neither GEMINI_API_KEY nor OPENCODE_API_KEY is configured in .env.local.",
      },
      { status: 400 }
    );
  }

  try {
    const fd = await req.formData();
    const rawPrompt = String(fd.get("prompt") ?? "").trim();
    const tournamentName = String(fd.get("tournamentName") ?? "Official Tournament");
    const matchCount = Number(fd.get("matchCount") ?? 0) || 0;
    const teamCount = Number(fd.get("teamCount") ?? 16) || 16;
    const requestedFamily = String(fd.get("family") ?? "auto");
    const aspectRatio = (String(fd.get("aspectRatio") ?? "4:5") as AspectRatioId) || "4:5";
    const preserveManualEdits = String(fd.get("preserveManualEdits") ?? "false") === "true";
    const existingRaw = fd.get("existingTemplate");
    const existingTemplate =
      typeof existingRaw === "string" && existingRaw.trim()
        ? (JSON.parse(existingRaw) as StandingsTemplateConfig)
        : null;

    let imageBuffer: Buffer | null = null;
    let imageMime = "image/png";
    const file = fd.get("referenceImage");
    if (file instanceof File && file.size > 0) {
      imageBuffer = Buffer.from(await file.arrayBuffer());
      imageMime = file.type || "image/png";
    }

    const familyHint =
      requestedFamily !== "auto"
        ? `Target Design Family: "${requestedFamily}".`
        : `Choose a fresh, contrasting Design Family (variation seed: ${Date.now()}).`;

    const prompt =
      rawPrompt ||
      "Create a broadcast-grade esports standings design with bold geometric background shapes and strong visual hierarchy.";

    const userInstruction = imageBuffer
      ? `Analyze the uploaded reference tournament poster. Ignore its text/team content; extract its visual layout, geometric background shapes (slashes, arcs, grids, beams), color contrast (light vs dark rows), typography, and composition for "${tournamentName}" (${teamCount} teams, ${matchCount} matches, aspect ratio ${aspectRatio}). ${familyHint} User direction: ${prompt}`
      : `Create a broadcast-grade standings template for "${tournamentName}" (${teamCount} teams, ${matchCount} matches, aspect ratio ${aspectRatio}). ${familyHint} User direction: ${prompt}`;

    const parts: Array<Record<string, unknown>> = [
      { text: `${TEMPLATE_V2_SYSTEM_PROMPT}\n\nRequest: ${userInstruction}` },
    ];
    if (imageBuffer) {
      parts.push({
        inlineData: {
          mimeType: imageMime,
          data: imageBuffer.toString("base64"),
        },
      });
    }

    let text = "";
    let lastError = "";

    if (geminiKey) {
      const resp = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
        {
          method: "POST",
          signal: AbortSignal.timeout(45000),
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
          },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              temperature: 0.92,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (resp.ok) {
        const json = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      } else {
        const errText = await resp.text();
        lastError = `Gemini API returned HTTP ${resp.status}: ${errText.slice(0, 180)}`;
      }
    }

    if (!text && opencodeKey) {
      const contentParts: Array<Record<string, unknown>> = [
        { type: "text", text: `${TEMPLATE_V2_SYSTEM_PROMPT}\n\nRequest: ${userInstruction}` },
      ];
      if (imageBuffer) {
        contentParts.push({
          type: "image_url",
          image_url: { url: `data:${imageMime};base64,${imageBuffer.toString("base64")}` },
        });
      }
      const ocResp = await fetch(`${opencodeBase}/chat/completions`, {
        method: "POST",
        signal: AbortSignal.timeout(45000),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${opencodeKey}`,
        },
        body: JSON.stringify({
          model: "gemini-4-hydrogen",
          temperature: 0.92,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: contentParts }],
        }),
      });
      if (ocResp.ok) {
        const ocJson = (await ocResp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        text = ocJson.choices?.[0]?.message?.content ?? "";
      } else {
        const errText = await ocResp.text();
        lastError = `OpenCode Zen returned HTTP ${ocResp.status}: ${errText.slice(0, 180)}`;
      }
    }

    if (!text) {
      return NextResponse.json(
        { error: lastError || "AI template generation returned empty output." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(text) as Partial<StandingsTemplateConfig>;

    const normalized = normalizeTemplateConfig({
      ...parsed,
      family:
        requestedFamily !== "auto"
          ? (requestedFamily as DesignFamilyId)
          : parsed.family,
      aspectRatio,
      source: imageBuffer ? "gemini_reference_image" : "gemini_prompt",
      // Preserve manual organizer assets, columns, and copy when regenerating
      ...(preserveManualEdits && existingTemplate
        ? {
            tagline: existingTemplate.tagline,
            titleTop: existingTemplate.titleTop,
            titleMain: existingTemplate.titleMain,
            subtitle: existingTemplate.subtitle,
            footerBadge: existingTemplate.footerBadge,
            footerSub: existingTemplate.footerSub,
            columns: existingTemplate.columns,
            assets: existingTemplate.assets,
          }
        : {}),
    });

    const saved = saveStandingsTemplate(normalized);
    return NextResponse.json({
      template: saved,
      templates: listStandingsTemplates(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Template generation failed",
      },
      { status: 500 }
    );
  }
}
