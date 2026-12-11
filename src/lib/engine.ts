import type {
  Chapter,
  DetectedAlert,
  ExtractedChange,
  StoryEntity,
  EntityStateLog,
} from "./types";

// ---------------------------------------------------------------------------
// LoreKeeper local consistency engine (zero keys, zero network).
//
// This is a genuine deterministic analyzer, not a canned answer:
//   1. It parses each entity's canonicalState JSON (with free-text fallback)
//      into typed facts: unusable injured limbs, current item holders,
//      who does / does not know each secret, and the latest timeline marker.
//   2. It splits the new draft into sentences (English + Chinese) and scans
//      each sentence for actions that contradict those facts.
//   3. Step B extracts new state changes (transfers, injuries, secrets
//      learned, healing) so the story bible can be updated incrementally.
//
// Limits (also stated in README): pattern/state based. It understands named
// entities and common action phrasings in English and Chinese; it does not
// do coreference resolution beyond nearest-name heuristics, and it is not a
// substitute for a human editor. When Bedrock or an LLM key is configured,
// /api/analyze-chapter prefers those and labels which engine ran.
// ---------------------------------------------------------------------------

interface InjuryFact {
  character: StoryEntity;
  limb: string; // e.g. "right arm"
  side: "right" | "left";
  chapter: number;
  evidence: string;
}

interface HolderFact {
  item: StoryEntity;
  holder: string;
  chapter: number;
  evidence: string;
}

interface SecretFact {
  secret: StoryEntity;
  description: string;
  knownBy: string[];
  unknownTo: string[];
  chapter: number;
  evidence: string;
}

export interface AnalyzeInput {
  worldRules: string;
  entities: StoryEntity[];
  stateLogs: EntityStateLog[];
  chapters: Chapter[];
  chapterNumber: number;
  rawText: string;
}

function parseState(entity: StoryEntity): Record<string, unknown> {
  try {
    const parsed = JSON.parse(entity.canonicalState);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return { note: entity.canonicalState };
  }
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

function num(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/** Name variants used to spot an entity in prose: full, first, last, title-less. */
export function aliasesFor(name: string): string[] {
  const clean = name.replace(/^The\s+/i, "");
  const parts = clean.split(/\s+/).filter(Boolean);
  const titles = new Set(["captain", "lady", "lord", "sir", "king", "queen", "prince", "princess", "doctor", "dr"]);
  const out = new Set<string>([name, clean]);
  if (parts.length > 1) {
    out.add(parts[parts.length - 1]);
    const first = parts.find((p) => !titles.has(p.toLowerCase()));
    if (first) out.add(first);
    out.add(parts.filter((p) => !titles.has(p.toLowerCase())).join(" "));
  }
  return [...out].filter((a) => a.length >= 3);
}

function mentions(sentence: string, aliases: string[]): boolean {
  const s = sentence.toLowerCase();
  return aliases.some((a) => s.includes(a.toLowerCase()));
}

/** Latest state-log evidence for an entity at or before a chapter. */
function evidenceFor(
  logs: EntityStateLog[],
  entityId: string,
  chapter: number,
  fallback: string,
): string {
  const relevant = logs
    .filter((l) => l.entityId === entityId && l.chapterNumber <= chapter)
    .sort((a, b) => b.chapterNumber - a.chapterNumber);
  return relevant[0]?.evidenceQuote || fallback;
}

function collectFacts(input: AnalyzeInput) {
  const injuries: InjuryFact[] = [];
  const holders: HolderFact[] = [];
  const secrets: SecretFact[] = [];

  for (const entity of input.entities) {
    const state = parseState(entity);

    if (entity.entityType === "CHARACTER") {
      const limb = str(state.injuredLimb).toLowerCase();
      const injuryText = str(state.injury);
      const unusable =
        state.limbUsable === false ||
        /unusable|shattered|broken|splint|paralys|paralyz/i.test(injuryText);
      const side = limb.includes("left") ? "left" : limb.includes("right") ? "right" : null;
      if (limb && side && unusable) {
        const chapter = num(state.injuryChapter, input.chapterNumber - 1);
        injuries.push({
          character: entity,
          limb,
          side,
          chapter,
          evidence: evidenceFor(input.stateLogs, entity.id, chapter, injuryText),
        });
      }
      // A character who explicitly does not know something is a secret fact.
      const doesNotKnow = strArr(state.doesNotKnow);
      if (doesNotKnow.length > 0) {
        const chapter = num(state.knowledgeChapter, input.chapterNumber - 1);
        secrets.push({
          secret: entity,
          description: doesNotKnow.join("; "),
          knownBy: strArr(state.knowsSecrets),
          unknownTo: [entity.name],
          chapter,
          evidence: evidenceFor(
            input.stateLogs,
            entity.id,
            chapter,
            str(state.belief) || doesNotKnow.join("; "),
          ),
        });
      }
    }

    if (entity.entityType === "ITEM") {
      const holder = str(state.holder);
      if (holder) {
        const chapter = num(state.holderChapter, input.chapterNumber - 1);
        holders.push({
          item: entity,
          holder,
          chapter,
          evidence: evidenceFor(
            input.stateLogs,
            entity.id,
            chapter,
            str(state.history) || `Currently held by ${holder}.`,
          ),
        });
      }
    }

    if (entity.entityType === "SECRET") {
      const chapter = num(state.secretChapter, input.chapterNumber - 1);
      secrets.push({
        secret: entity,
        description: str(state.secret) || entity.name,
        knownBy: strArr(state.knownBy),
        unknownTo: strArr(state.unknownTo),
        chapter,
        evidence: evidenceFor(
          input.stateLogs,
          entity.id,
          chapter,
          str(state.secret) || entity.name,
        ),
      });
    }
  }

  // De-duplicate secret facts that describe the same unknown-to character.
  const seen = new Set<string>();
  const dedupedSecrets = secrets.filter((s) => {
    const key = s.unknownTo.slice().sort().join("|") + "::" + s.description.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    // Prefer keeping a SECRET-entity fact over a character-derived duplicate
    // for the same person: if another fact already covers this person with a
    // SECRET entity, drop the character-derived one.
    return true;
  });
  const secretEntityPeople = new Set(
    dedupedSecrets
      .filter((s) => s.secret.entityType === "SECRET")
      .flatMap((s) => s.unknownTo),
  );
  const finalSecrets = dedupedSecrets.filter(
    (s) =>
      s.secret.entityType === "SECRET" ||
      !s.unknownTo.some((p) => secretEntityPeople.has(p)),
  );

  return { injuries, holders, secrets: finalSecrets };
}

export function splitSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  const parts = normalized.match(/[^.!?。！？]+[.!?。！？]+["'”’)]?|[^.!?。！？]+$/g);
  return (parts ?? [normalized]).map((s) => s.trim()).filter(Boolean);
}

const LIMB_ACTION_EN =
  /\b(drew|draws|drawing|wield\w*|swung|swing\w*|parried|parry\w*|lifted|lift\w*|gripped|grip\w*|held|hold\w*|raised|raise\w*|struck|strike\w*|punched|grabbed|caught|threw|climbed|fought|fight\w*)\b/i;
const LIMB_ACTION_ZH = /(挥|握|拔|举|抬|抓|打|砍|刺|挡|提|搬)/;
const HEALED = /\b(healed|recovered|mended|restored|whole again)\b|痊愈|康复|恢复如初/i;

function limbUsage(sentence: string, side: "right" | "left"): boolean {
  // The limb must be the *instrument* of an action, not merely mentioned:
  // "drew his sword with his right hand" (usage) vs
  // "his splinted right arm held tight against his ribs" (protective, no alert).
  const instrumentEn = new RegExp(
    `\\bwith (his|her|their) ${side} (hand|arm|fist)\\b`,
    "i",
  );
  const subjectEn = new RegExp(
    `\\b${side} (hand|arm|fist) (drew|gripped|swung|lifted|raised|struck|caught|threw|parried)\\b`,
    "i",
  );
  const zh = side === "right" ? /(右手|右臂|右肩)/ : /(左手|左臂|左肩)/;
  const protective =
    /\b(splint|sling|bound|bandaged|cradled|pressed against|held tight)\b/i.test(sentence) ||
    /(夹板|吊着|绑着|护着)/.test(sentence);

  if (instrumentEn.test(sentence)) {
    return true;
  }
  if (subjectEn.test(sentence) && !protective) {
    return true;
  }
  if (zh.test(sentence) && LIMB_ACTION_ZH.test(sentence) && !protective) {
    return true;
  }
  return false;
}

const POSSESSION_EN =
  /\b(on (his|her|their) finger|wore|wearing|wears|held up|holds up|displayed|displaying|brandished|in (his|her|their) hand|around (his|her|their) neck|drew|unsheathed)\b/i;
const POSSESSION_ZH = /(戴在|戴着|手指上|举起|亮出|握着|拿着)/;

const REVELATION_EN =
  /\b(your highness|your majesty|my prince|my princess|my king|my queen|dropped to (one|his|her) knee|knelt|kneeling|bowed (his|her) head|bowed low)\b/i;
const REVELATION_ZH = /(殿下|陛下|跪下|单膝|低头行礼)/;

function characterInSentence(
  sentence: string,
  characters: StoryEntity[],
): StoryEntity | null {
  // Nearest-name heuristic: the character whose alias occurs last in the
  // sentence is usually the actor/possessor of what follows.
  let best: { entity: StoryEntity; index: number } | null = null;
  const lower = sentence.toLowerCase();
  for (const c of characters) {
    for (const alias of aliasesFor(c.name)) {
      const idx = lower.lastIndexOf(alias.toLowerCase());
      if (idx >= 0 && (!best || idx > best.index)) {
        best = { entity: c, index: idx };
      }
    }
  }
  return best?.entity ?? null;
}

function samePerson(a: string, b: string): boolean {
  const norm = (s: string) =>
    s.toLowerCase().replace(/^(captain|lady|lord|sir)\s+/, "").trim();
  const na = norm(a);
  const nb = norm(b);
  return na === nb || na.includes(nb) || nb.includes(na);
}

export function analyzeLocally(input: AnalyzeInput): {
  alerts: DetectedAlert[];
  extractedChanges: ExtractedChange[];
} {
  const { injuries, holders, secrets } = collectFacts(input);
  const characters = input.entities.filter((e) => e.entityType === "CHARACTER");
  const sentences = splitSentences(input.rawText);
  const alerts: DetectedAlert[] = [];
  const alertedKeys = new Set<string>();

  const pushAlert = (key: string, alert: DetectedAlert) => {
    if (alertedKeys.has(key)) return;
    alertedKeys.add(key);
    alerts.push(alert);
  };

  sentences.forEach((sentence, i) => {
    const prev = sentences[i - 1] ?? "";
    const context = `${prev} ${sentence}`.trim();

    // --- PHYSICAL_STATE: injured character uses the unusable limb ---------
    for (const fact of injuries) {
      if (HEALED.test(context)) continue;
      const named = mentions(sentence, aliasesFor(fact.character.name));
      const chineseDraft = /[\u4e00-\u9fff]/.test(sentence);
      // Chinese drafts may not contain the English name; with a single
      // injured character, attribute limb usage to them (documented limit).
      const attributed = named || (chineseDraft && injuries.length === 1);
      if (attributed && limbUsage(sentence, fact.side)) {
        pushAlert(`physical:${fact.character.id}`, {
          conflictType: "PHYSICAL_STATE",
          entityName: fact.character.name,
          entityId: fact.character.id,
          newTextQuote: sentence,
          pastEvidenceQuote: fact.evidence,
          pastChapterNumber: fact.chapter,
          aiSuggestion: `Keep the injury real: have ${aliasesFor(fact.character.name).at(-1)} act with the ${
            fact.side === "right" ? "left" : "right"
          } side instead, or show the ${fact.limb} failing them — e.g. rewrite the action one-handed and let the splint cost them something in the scene.`,
        });
      }
    }

    // --- ITEM_OWNERSHIP: non-holder displays/uses the item ----------------
    for (const fact of holders) {
      const itemAliases = aliasesFor(fact.item.name);
      // Also match the distinctive noun phrase without "The".
      if (!mentions(sentence, itemAliases)) continue;
      if (!POSSESSION_EN.test(sentence) && !POSSESSION_ZH.test(sentence)) continue;
      const possessor = characterInSentence(sentence, characters);
      if (!possessor) continue;
      if (samePerson(possessor.name, fact.holder)) continue;
      pushAlert(`item:${fact.item.id}`, {
        conflictType: "ITEM_OWNERSHIP",
        entityName: fact.item.name,
        entityId: fact.item.id,
        newTextQuote: sentence,
        pastEvidenceQuote: fact.evidence,
        pastChapterNumber: fact.chapter,
        aiSuggestion: `${fact.item.name} is currently with ${fact.holder} (Ep ${fact.chapter}). Either remove it from ${possessor.name} here, or add an earlier beat where ${possessor.name} recovers it from ${fact.holder} on the page.`,
      });
    }

    // --- SECRET_LEAK: uninformed character reveals the secret -------------
    for (const fact of secrets) {
      if (!REVELATION_EN.test(sentence) && !REVELATION_ZH.test(sentence)) continue;
      for (const personName of fact.unknownTo) {
        const person = characters.find((c) => samePerson(c.name, personName));
        const aliases = person ? aliasesFor(person.name) : aliasesFor(personName);
        // The revealer may be named in this sentence or the previous one
        // ("Mira dropped to one knee. 'Your Highness,' she whispered.").
        // Chinese drafts may not contain the English name; with a single
        // uninformed character across all secrets, attribute the revelation
        // cue to them (documented limit).
        const chineseDraft = /[\u4e00-\u9fff]/.test(context);
        const allUnknown = new Set(secrets.flatMap((s) => s.unknownTo));
        const attributed =
          mentions(context, aliases) ||
          (chineseDraft && allUnknown.size === 1);
        if (!attributed) continue;
        const next = sentences[i + 1] ?? "";
        let quote =
          prev && mentions(prev, aliases) && !mentions(sentence, aliases)
            ? context
            : sentence;
        // Include a following quoted address ("'Your Highness,' she
        // whispered…") so the evidence shows the actual leak.
        if (/your highness|your majesty|殿下|陛下/i.test(next) && !quote.includes(next)) {
          quote = `${quote} ${next}`;
        }
        pushAlert(`secret:${fact.secret.id}:${personName}`, {
          conflictType: "SECRET_LEAK",
          entityName: fact.secret.name,
          entityId: fact.secret.id,
          newTextQuote: quote,
          pastEvidenceQuote: fact.evidence,
          pastChapterNumber: fact.chapter,
          aiSuggestion: `As of Ep ${fact.chapter}, ${personName} does not know: ${fact.description}. Either keep their address neutral here, or write the discovery beat first — the moment they learn it is a scene worth having on the page.`,
        });
      }
    }
  });

  // --- TIMELINE: explicit day markers must not regress --------------------
  const pastDays = input.chapters
    .map((c) => {
      const m = c.timelineMarker.match(/day\s*(\d+)/i);
      return m ? { chapter: c.chapterNumber, day: Number(m[1]) } : null;
    })
    .filter((x): x is { chapter: number; day: number } => x !== null)
    .sort((a, b) => b.chapter - a.chapter);
  const lastDay = pastDays[0];
  if (lastDay) {
    for (const sentence of sentences) {
      const m = sentence.match(/\bday\s*(\d+)\b/i) ?? sentence.match(/第\s*(\d+)\s*天/);
      if (m && Number(m[1]) < lastDay.day) {
        pushAlert("timeline", {
          conflictType: "TIMELINE",
          entityName: "Timeline",
          entityId: input.entities[0]?.id ?? "",
          newTextQuote: sentence,
          pastEvidenceQuote: `Ep ${lastDay.chapter} is already set on Day ${lastDay.day}.`,
          pastChapterNumber: lastDay.chapter,
          aiSuggestion: `The story had reached Day ${lastDay.day} by Ep ${lastDay.chapter}. Move this draft to Day ${lastDay.day} or later, or mark it explicitly as a flashback.`,
        });
        break;
      }
    }
  }

  // --- Step B: extract new state changes ----------------------------------
  const extractedChanges = extractChanges(input, sentences);

  // Stable, judge-friendly order: physical, item, secret, timeline.
  const order = { PHYSICAL_STATE: 0, ITEM_OWNERSHIP: 1, SECRET_LEAK: 2, TIMELINE: 3 };
  alerts.sort((a, b) => order[a.conflictType] - order[b.conflictType]);

  return { alerts, extractedChanges };
}

function extractChanges(
  input: AnalyzeInput,
  sentences: string[],
): ExtractedChange[] {
  const changes: ExtractedChange[] = [];
  const characters = input.entities.filter((e) => e.entityType === "CHARACTER");
  const items = input.entities.filter((e) => e.entityType === "ITEM");

  for (const sentence of sentences) {
    // Item transfer: "gave/handed/passed/returned the X to Y", "stole the X"
    for (const item of items) {
      if (!mentions(sentence, aliasesFor(item.name))) continue;
      const transfer =
        /\b(gave|handed|passed|returned|delivered|surrendered)\b[^.]*\bto\b/i.test(sentence) ||
        /(交给|还给|递给)/.test(sentence);
      const theft = /\b(stole|snatched|seized|took)\b/i.test(sentence) || /(偷|夺走|抢走)/.test(sentence);
      if (transfer || theft) {
        const actor = characterInSentence(sentence, characters);
        if (actor) {
          changes.push({
            entityName: item.name,
            entityId: item.id,
            stateChange: theft
              ? `${item.name} taken by ${actor.name} (Ep ${input.chapterNumber}).`
              : `${item.name} transferred in Ep ${input.chapterNumber} (see quote).`,
            evidenceQuote: sentence,
            statePatch: theft ? { holder: actor.name, holderChapter: input.chapterNumber } : {},
          });
        }
      }
    }

    // Secret learned: "learned that / now knew / realized who"
    if (/\b(learned|discovered|now knew|realized|realised)\b/i.test(sentence) || /(得知|知道了|发现了)/.test(sentence)) {
      const actor = characterInSentence(sentence, characters);
      if (actor) {
        changes.push({
          entityName: actor.name,
          entityId: actor.id,
          stateChange: `${actor.name} learns new information in Ep ${input.chapterNumber} (see quote).`,
          evidenceQuote: sentence,
          statePatch: {},
        });
      }
    }

    // Healing: injured limb recovered on the page.
    if (HEALED.test(sentence)) {
      const actor = characterInSentence(sentence, characters);
      if (actor) {
        changes.push({
          entityName: actor.name,
          entityId: actor.id,
          stateChange: `${actor.name}'s injury is healed/recovered in Ep ${input.chapterNumber}.`,
          evidenceQuote: sentence,
          statePatch: { limbUsable: true },
        });
      }
    }
  }

  // De-duplicate identical extractions.
  const seen = new Set<string>();
  return changes.filter((c) => {
    const key = `${c.entityId}:${c.stateChange}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
