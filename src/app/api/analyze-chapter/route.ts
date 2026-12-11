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

export async function POST(request: Request) {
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
