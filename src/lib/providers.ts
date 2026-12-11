import type { AnalyzeInput } from "./engine";
import type { DetectedAlert, ExtractedChange } from "./types";

// Optional cloud providers for /api/analyze-chapter.
//
// Provider order (documented in README):
//   1. Amazon Bedrock Converse API — when BEDROCK_MODEL_ID is set and AWS
//      credentials with Bedrock model access are available (on Amplify, the
//      environment role provides credentials; locally, the standard AWS
//      credential chain is used). No keys are ever hard-coded.
//   2. LLM_API_KEY — an OpenAI-compatible chat endpoint (LLM_API_URL /
//      LLM_MODEL overridable), when the key env var is set.
//   3. Built-in local consistency engine (default; zero keys).
//
// Every provider returns the same strict-JSON shape, and the API response
// labels which engine actually ran. If a configured provider fails, the
// route falls back to the local engine and says so in engineNote.

export interface ProviderResult {
  alerts: DetectedAlert[];
  extractedChanges: ExtractedChange[];
}

const SYSTEM_PROMPT = `You are LoreKeeper's story-consistency checker for novelists and scriptwriters.
You are given a story's world rules, the canonical state of its entities (characters, items, secrets), and a new draft chapter in English or Chinese.
Find factual contradictions between the draft and canonical state: injured characters using unusable limbs, characters displaying items they no longer possess, characters revealing secrets they do not know, and timeline regressions.
Also extract genuine new state changes the draft establishes (transfers, injuries, secrets learned, healing).
Reply with STRICT JSON only, no markdown fences, in this shape:
{"alerts":[{"conflictType":"ITEM_OWNERSHIP|PHYSICAL_STATE|SECRET_LEAK|TIMELINE","entityName":"...","newTextQuote":"exact quote from draft","pastEvidenceQuote":"exact quote or state text from canon","pastChapterNumber":3,"aiSuggestion":"one minimal fix","fixedSentence":"full replacement sentence for newTextQuote, consistent with canon"}],"extractedChanges":[{"entityName":"...","stateChange":"...","evidenceQuote":"exact quote from draft"}]}
Quote the draft exactly. If there are no contradictions, return an empty alerts array. Do not invent facts not present in the input.`;

function buildUserPrompt(input: AnalyzeInput): string {
  const entities = input.entities
    .map(
      (e) =>
        `- ${e.name} [${e.entityType}] canonicalState: ${e.canonicalState}`,
    )
    .join("\n");
  const logs = input.stateLogs
    .map(
      (l) =>
        `- Ep ${l.chapterNumber}: ${l.stateChange} Evidence: "${l.evidenceQuote}"`,
    )
    .join("\n");
  return [
    `World rules: ${input.worldRules}`,
    ``,
    `Canonical entities:`,
    entities,
    ``,
    `State history:`,
    logs,
    ``,
    `New draft (chapter ${input.chapterNumber}):`,
    input.rawText,
  ].join("\n");
}

function parseProviderJson(
  text: string,
  input: AnalyzeInput,
): ProviderResult {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Provider returned no JSON object");
  const parsed = JSON.parse(text.slice(start, end + 1)) as {
    alerts?: Array<Record<string, unknown>>;
    extractedChanges?: Array<Record<string, unknown>>;
  };
  const idFor = (name: string) =>
    input.entities.find(
      (e) => e.name.toLowerCase() === name.toLowerCase(),
    )?.id ?? input.entities[0]?.id ?? "";
  const validTypes = new Set([
    "ITEM_OWNERSHIP",
    "PHYSICAL_STATE",
    "SECRET_LEAK",
    "TIMELINE",
  ]);
  const alerts: DetectedAlert[] = (parsed.alerts ?? [])
    .filter((a) => validTypes.has(String(a.conflictType)))
    .map((a) => ({
      conflictType: a.conflictType as DetectedAlert["conflictType"],
      entityName: String(a.entityName ?? ""),
      entityId: idFor(String(a.entityName ?? "")),
      newTextQuote: String(a.newTextQuote ?? ""),
      pastEvidenceQuote: String(a.pastEvidenceQuote ?? ""),
      pastChapterNumber:
        typeof a.pastChapterNumber === "number"
          ? a.pastChapterNumber
          : input.chapterNumber - 1,
      aiSuggestion: String(a.aiSuggestion ?? ""),
      fixedSentence:
        typeof a.fixedSentence === "string" && a.fixedSentence.trim()
          ? a.fixedSentence
          : undefined,
    }));
  const extractedChanges: ExtractedChange[] = (
    parsed.extractedChanges ?? []
  ).map((c) => ({
    entityName: String(c.entityName ?? ""),
    entityId: idFor(String(c.entityName ?? "")),
    stateChange: String(c.stateChange ?? ""),
    evidenceQuote: String(c.evidenceQuote ?? ""),
    statePatch: {},
  }));
  return { alerts, extractedChanges };
}

export function bedrockConfigured(): boolean {
  return Boolean(process.env.BEDROCK_MODEL_ID);
}

export async function analyzeWithBedrock(
  input: AnalyzeInput,
): Promise<ProviderResult> {
  const modelId = process.env.BEDROCK_MODEL_ID as string;
  // Dynamic import: the AWS SDK is only loaded when Bedrock is configured,
  // so the zero-key demo path never touches it.
  const { BedrockRuntimeClient, ConverseCommand } = await import(
    "@aws-sdk/client-bedrock-runtime"
  );
  const client = new BedrockRuntimeClient({
    // The Amplify Gen 3 Bedrock integration injects BEDROCK_REGION (and
    // BEDROCK_MODEL_ID); prefer it so the integration works with zero
    // manual env vars.
    region:
      process.env.BEDROCK_REGION ??
      process.env.AWS_REGION ??
      process.env.AWS_DEFAULT_REGION ??
      "us-east-1",
  });
  const response = await client.send(
    new ConverseCommand({
      modelId,
      system: [{ text: SYSTEM_PROMPT }],
      messages: [
        { role: "user", content: [{ text: buildUserPrompt(input) }] },
      ],
      inferenceConfig: { maxTokens: 2048, temperature: 0 },
    }),
  );
  const text =
    response.output?.message?.content
      ?.map((block) => ("text" in block ? block.text : ""))
      .join("") ?? "";
  return parseProviderJson(text, input);
}

export function llmConfigured(): boolean {
  return Boolean(process.env.LLM_API_KEY);
}

export async function analyzeWithLlm(
  input: AnalyzeInput,
): Promise<ProviderResult> {
  const url =
    process.env.LLM_API_URL ?? "https://api.openai.com/v1/chat/completions";
  const model = process.env.LLM_MODEL ?? "gpt-4o-mini";
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.LLM_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(input) },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`LLM endpoint returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content ?? "";
  return parseProviderJson(text, input);
}
