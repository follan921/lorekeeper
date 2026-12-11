import { NextResponse } from "next/server";
import { analyzeLocally, type AnalyzeInput } from "@/lib/engine";
import {
  analyzeWithBedrock,
  analyzeWithLlm,
  bedrockConfigured,
  llmConfigured,
} from "@/lib/providers";
import type { AnalyzeResponse } from "@/lib/types";

// POST /api/analyze-chapter
//
// Body: { worldRules, entities, stateLogs, chapters, chapterNumber, rawText }
// Provider order: Bedrock (BEDROCK_MODEL_ID set) -> LLM_API_KEY -> local
// engine. The response always labels which engine ran; a configured cloud
// provider that fails falls back to the local engine with an honest note,
// so the judge demo never dead-ends on missing credentials.
//
// Rate limiting: per-IP sliding window, 30 requests/hour by default
// (ANALYZE_RATE_LIMIT_PER_HOUR overrides, mainly for tests). This is
// best-effort cost protection for the Bedrock path, not a hard guarantee:
// serverless instances each hold their own in-memory counters, so a client
// spread across instances can exceed the nominal limit. Over-limit
// requests get HTTP 429; the demo UI then runs the local engine fallback
// so judges are never hard-blocked.

const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const rateLimitBuckets = new Map<string, number[]>();

function rateLimitPerHour(): number {
  const raw = Number(process.env.ANALYZE_RATE_LIMIT_PER_HOUR);
  return Number.isFinite(raw) && raw > 0 ? raw : 30;
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const firstHop = forwarded?.split(",")[0]?.trim();
  return firstHop || "shared";
}

/** Returns seconds until the oldest in-window request expires, or null. */
function checkRateLimit(request: Request): number | null {
  const now = Date.now();
  const key = clientIp(request);
  const hits = (rateLimitBuckets.get(key) ?? []).filter(
    (t) => now - t < RATE_LIMIT_WINDOW_MS,
  );
  if (hits.length >= rateLimitPerHour()) {
    rateLimitBuckets.set(key, hits);
    return Math.max(1, Math.ceil((hits[0] + RATE_LIMIT_WINDOW_MS - now) / 1000));
  }
  hits.push(now);
  rateLimitBuckets.set(key, hits);
  return null;
}

export async function POST(request: Request) {
  const retryAfterSeconds = checkRateLimit(request);
  if (retryAfterSeconds !== null) {
    return NextResponse.json(
      {
        error:
          "Rate limit reached for the analysis API (30 checks/hour per visitor). The demo's built-in local engine can still check your draft.",
        retryAfterSeconds,
      },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
    );
  }
  let body: Partial<AnalyzeInput>;
  try {
    body = (await request.json()) as Partial<AnalyzeInput>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.rawText || typeof body.rawText !== "string") {
    return NextResponse.json(
      { error: "rawText (the new draft) is required" },
      { status: 400 },
    );
  }

  const input: AnalyzeInput = {
    worldRules: body.worldRules ?? "",
    entities: body.entities ?? [],
    stateLogs: body.stateLogs ?? [],
    chapters: body.chapters ?? [],
    chapterNumber: body.chapterNumber ?? (body.chapters?.length ?? 0) + 1,
    rawText: body.rawText,
  };

  const notes: string[] = [];

  if (bedrockConfigured()) {
    try {
      const result = await analyzeWithBedrock(input);
      const response: AnalyzeResponse = {
        engine: "bedrock",
        engineNote: `Amazon Bedrock Converse API (${process.env.BEDROCK_MODEL_ID})`,
        ...result,
      };
      return NextResponse.json(response);
    } catch (err) {
      notes.push(
        `Bedrock was configured but failed (${err instanceof Error ? err.message : "unknown error"}); fell back.`,
      );
    }
  }

  if (llmConfigured()) {
    try {
      const result = await analyzeWithLlm(input);
      const response: AnalyzeResponse = {
        engine: "llm",
        engineNote: [
          `Configured LLM API (${process.env.LLM_MODEL ?? "gpt-4o-mini"})`,
          ...notes,
        ].join(" "),
        ...result,
      };
      return NextResponse.json(response);
    } catch (err) {
      notes.push(
        `LLM API was configured but failed (${err instanceof Error ? err.message : "unknown error"}); fell back.`,
      );
    }
  }

  const result = analyzeLocally(input);
  const response: AnalyzeResponse = {
    engine: "local",
    engineNote: [
      "Built-in local consistency engine (zero keys, runs on-device logic server-side; set BEDROCK_MODEL_ID or LLM_API_KEY to use a cloud model).",
      ...notes,
    ].join(" "),
    ...result,
  };
  return NextResponse.json(response);
}
