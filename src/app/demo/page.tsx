"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import TopBar from "@/components/TopBar";
import { analyzeLocally } from "@/lib/engine";
import {
  EPISODE_6_DRAFTS,
  SAMPLES,
  seedWorkspaceFor,
  type SampleId,
} from "@/lib/seed";
import type {
  AlertStatus,
  AnalyzeResponse,
  ConsistencyAlert,
  EntityType,
  ExtractedChange,
  StoryEntity,
  WorkspaceState,
} from "@/lib/types";

const storageKey = (sample: SampleId) => `lorekeeper-demo-v2-${sample}`;

const CONFLICT_LABEL: Record<string, string> = {
  PHYSICAL_STATE: "Physical state",
  ITEM_OWNERSHIP: "Item ownership",
  SECRET_LEAK: "Secret leak",
  TIMELINE: "Timeline",
};

const ENGINE_LABEL: Record<string, string> = {
  bedrock: "Amazon Bedrock",
  llm: "Configured LLM API",
  local: "Built-in local engine",
};

function loadWorkspace(sample: SampleId): WorkspaceState {
  try {
    const raw = window.localStorage.getItem(storageKey(sample));
    if (raw) return JSON.parse(raw) as WorkspaceState;
  } catch {
    // fall through to seed
  }
  return seedWorkspaceFor(sample);
}

function parseState(entity: StoryEntity): Record<string, unknown> {
  try {
    return JSON.parse(entity.canonicalState) as Record<string, unknown>;
  } catch {
    return { note: entity.canonicalState };
  }
}

/** Find a quote in the draft, tolerating whitespace differences. */
function findQuote(
  draft: string,
  quote: string,
): { start: number; end: number } | null {
  const exact = draft.indexOf(quote);
  if (exact >= 0) return { start: exact, end: exact + quote.length };
  const pattern = quote
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+");
  const m = new RegExp(pattern).exec(draft);
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}

// ---------------------------------------------------------------------------
// Relationship graph derivation: edges come from entity canonical state
// (item holder / possessions, secret knownBy / unknownTo, injury location),
// so both the English and Chinese seeded datasets render without any
// name-specific layout code.
// ---------------------------------------------------------------------------

interface GraphEdge {
  from: string;
  to: string;
  label: string;
  dashed?: boolean;
}

function entityByName(
  entities: StoryEntity[],
  name: string,
): StoryEntity | undefined {
  const norm = (s: string) => s.toLowerCase().replace(/^the\s+/, "").trim();
  return entities.find(
    (e) =>
      norm(e.name) === norm(name) ||
      norm(e.name).includes(norm(name)) ||
      norm(name).includes(norm(e.name)),
  );
}

function deriveEdges(entities: StoryEntity[]): GraphEdge[] {
  const edges: GraphEdge[] = [];
  const seen = new Set<string>();
  const add = (edge: GraphEdge) => {
    const key = `${edge.from}->${edge.to}:${edge.label}`;
    if (edge.from === edge.to || seen.has(key)) return;
    seen.add(key);
    edges.push(edge);
  };

  for (const entity of entities) {
    const state = parseState(entity);
    if (entity.entityType === "ITEM" && typeof state.holder === "string") {
      const holder = entityByName(entities, state.holder);
      if (holder) add({ from: holder.id, to: entity.id, label: "holds" });
    }
    if (entity.entityType === "CHARACTER") {
      const possessions = Array.isArray(state.possessions)
        ? (state.possessions as string[])
        : [];
      for (const name of possessions) {
        const item = entityByName(entities, name);
        if (item) add({ from: entity.id, to: item.id, label: "holds" });
      }
      const injury = typeof state.injury === "string" ? state.injury : "";
      for (const loc of entities.filter((e) => e.entityType === "LOCATION")) {
        if (injury.includes(loc.name)) {
          add({ from: entity.id, to: loc.id, label: "injured at" });
        }
      }
    }
    if (entity.entityType === "SECRET") {
      const knownBy = Array.isArray(state.knownBy)
        ? (state.knownBy as string[])
        : [];
      const unknownTo = Array.isArray(state.unknownTo)
        ? (state.unknownTo as string[])
        : [];
      for (const name of knownBy) {
        const person = entityByName(entities, name);
        if (person) add({ from: person.id, to: entity.id, label: "knows" });
      }
      for (const name of unknownTo) {
        const person = entityByName(entities, name);
        if (person)
          add({
            from: person.id,
            to: entity.id,
            label: "does not know",
            dashed: true,
          });
      }
    }
  }
  return edges;
}

const NODE_FILL: Record<EntityType, string> = {
  CHARACTER: "#b45309",
  ITEM: "#0f766e",
  SECRET: "#be123c",
  LOCATION: "#57534e",
};

function RelationshipGraph({
  entities,
  selectedEntityId,
  onSelect,
}: {
  entities: StoryEntity[];
  selectedEntityId: string;
  onSelect: (id: string) => void;
}) {
  const edges = useMemo(() => deriveEdges(entities), [entities]);

  const columns: Record<EntityType, number> = {
    CHARACTER: 72,
    ITEM: 196,
    LOCATION: 196,
    SECRET: 316,
  };
  const byColumn = new Map<number, StoryEntity[]>();
  for (const e of entities) {
    const x = columns[e.entityType];
    byColumn.set(x, [...(byColumn.get(x) ?? []), e]);
  }
  const maxRows = Math.max(1, ...[...byColumn.values()].map((v) => v.length));
  const height = Math.max(240, maxRows * 92 + 36);
  const pos = new Map<string, { x: number; y: number }>();
  for (const [x, list] of byColumn) {
    list.forEach((e, i) => {
      pos.set(e.id, {
        x,
        y: ((i + 1) * height) / (list.length + 1),
      });
    });
  }

  return (
    <div className="rounded-2xl border border-[var(--color-night-line)] bg-[var(--color-night-soft)] p-3">
      <svg
        viewBox={`0 0 388 ${height}`}
        className="w-full"
        role="img"
        aria-label="Entity relationship graph"
      >
        <defs>
          <marker
            id="lk-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#a8a29e" />
          </marker>
        </defs>
        {edges.map((edge, i) => {
          const a = pos.get(edge.from);
          const b = pos.get(edge.to);
          if (!a || !b) return null;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          const x1 = a.x + ux * 20;
          const y1 = a.y + uy * 20;
          const x2 = b.x - ux * 24;
          const y2 = b.y - uy * 24;
          return (
            <g key={i}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={edge.dashed ? "#f87171" : "#a8a29e"}
                strokeWidth="1.5"
                strokeDasharray={edge.dashed ? "5 4" : undefined}
                markerEnd="url(#lk-arrow)"
              />
              <text
                x={(x1 + x2) / 2}
                y={(y1 + y2) / 2 - 4}
                textAnchor="middle"
                fontSize="10"
                fill={edge.dashed ? "#fca5a5" : "#d6d3d1"}
              >
                {edge.label}
              </text>
            </g>
          );
        })}
        {entities.map((entity) => {
          const p = pos.get(entity.id);
          if (!p) return null;
          const selected = entity.id === selectedEntityId;
          const label =
            entity.name.length > 18
              ? `${entity.name.slice(0, 17)}…`
              : entity.name;
          return (
            <g
              key={entity.id}
              onClick={() => onSelect(entity.id)}
              className="cursor-pointer"
              role="button"
              aria-label={`Show timeline for ${entity.name}`}
            >
              <title>{entity.name}</title>
              <circle
                cx={p.x}
                cy={p.y}
                r="18"
                fill={NODE_FILL[entity.entityType]}
                stroke={selected ? "#fbbf24" : "#292524"}
                strokeWidth={selected ? 3 : 1.5}
              />
              <text
                x={p.x}
                y={p.y + 4}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill="#fff7ed"
              >
                {entity.name.replace(/^The\s+/i, "").charAt(0)}
              </text>
              <text
                x={p.x}
                y={p.y + 32}
                textAnchor="middle"
                fontSize="10.5"
                fill={selected ? "#fcd34d" : "#e7e5e4"}
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="px-2 pb-1 text-xs text-stone-500">
        Click a node to pin its state timeline above. Dashed red = does not
        know the secret.
      </p>
    </div>
  );
}

export default function DemoPage() {
  const [sample, setSample] = useState<SampleId>("en");
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [selectedEpisode, setSelectedEpisode] = useState<number | "draft">(
    "draft",
  );
  const [draft, setDraft] = useState("");
  const [draftChapter, setDraftChapter] = useState(6);
  const [running, setRunning] = useState(false);
  const [engineLabel, setEngineLabel] = useState<string | null>(null);
  const [engineNote, setEngineNote] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedChange[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [entityFilter, setEntityFilter] = useState<EntityType | "ALL">("ALL");
  const [bibleView, setBibleView] = useState<"cards" | "graph">("cards");
  const [selectedEntityId, setSelectedEntityId] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [hasRun, setHasRun] = useState(false);
  const [draftFlash, setDraftFlash] = useState(false);
  const draftRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const ws = loadWorkspace("en");
    setWorkspace(ws);
    setSelectedEntityId(
      ws.entities.find((e) => e.entityType === "CHARACTER")?.id ??
        ws.entities[0]?.id ??
        "",
    );
  }, []);

  useEffect(() => {
    if (workspace) {
      try {
        window.localStorage.setItem(
          storageKey(sample),
          JSON.stringify(workspace),
        );
      } catch {
        // storage full/blocked: demo still works in-memory
      }
    }
  }, [workspace, sample]);

  const selectedEntity = useMemo(
    () => workspace?.entities.find((e) => e.id === selectedEntityId) ?? null,
    [workspace, selectedEntityId],
  );

  if (!workspace) {
    return (
      <main className="min-h-screen">
        <TopBar />
        <p className="mx-auto max-w-6xl px-6 py-20 text-center text-stone-400">
          Loading the judge demo workspace…
        </p>
      </main>
    );
  }

  const { project, chapters, entities, stateLogs, alerts } = workspace;
  const unresolved = alerts.filter((a) => a.status === "UNRESOLVED");

  function switchSample(next: SampleId) {
    if (next === sample) return;
    const ws = loadWorkspace(next);
    setSample(next);
    setWorkspace(ws);
    setDraft("");
    setDraftChapter(6);
    setExtracted([]);
    setEngineLabel(null);
    setEngineNote(null);
    setError(null);
    setHasRun(false);
    setSelectedEpisode("draft");
    setEntityFilter("ALL");
    setSelectedEntityId(
      ws.entities.find((e) => e.entityType === "CHARACTER")?.id ??
        ws.entities[0]?.id ??
        "",
    );
  }

  async function runCheck() {
    if (!workspace || !draft.trim()) return;
    setRunning(true);
    setError(null);
    const input = {
      worldRules: workspace.project.worldRules,
      entities: workspace.entities,
      stateLogs: workspace.stateLogs,
      chapters: workspace.chapters,
      chapterNumber: draftChapter,
      rawText: draft,
    };
    let data: AnalyzeResponse;
    try {
      const res = await fetch("/api/analyze-chapter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        throw new Error(
          res.status === 429
            ? "rate-limited"
            : `Analysis failed (HTTP ${res.status})`,
        );
      }
      data = (await res.json()) as AnalyzeResponse;
      setEngineLabel(ENGINE_LABEL[data.engine] ?? data.engine);
      setEngineNote(data.engineNote);
    } catch (err) {
      // API unreachable or rate-limited: run the same built-in engine in
      // the browser so the demo never dead-ends, labeled as the fallback.
      const rateLimited = err instanceof Error && err.message === "rate-limited";
      const local = analyzeLocally(input);
      data = {
        engine: "local",
        engineNote: rateLimited
          ? "Analysis API rate limit reached (30 checks/hour) — ran the built-in consistency engine locally in your browser instead."
          : "Analysis API unreachable — ran the built-in consistency engine locally in your browser.",
        ...local,
      };
      setEngineLabel("Built-in local engine (browser fallback)");
      setEngineNote(data.engineNote);
    }
    try {
      setExtracted(data.extractedChanges);
      setHasRun(true);

      setWorkspace((ws) => {
        if (!ws) return ws;
        const existingKeys = new Set(
          ws.alerts.map(
            (a) => `${a.conflictType}:${a.entityId}:${a.newTextQuote}`,
          ),
        );
        const newAlerts: ConsistencyAlert[] = data.alerts
          .filter(
            (a) =>
              !existingKeys.has(
                `${a.conflictType}:${a.entityId}:${a.newTextQuote}`,
              ),
          )
          .map((a, i) => ({
            id: `alert-${Date.now()}-${i}`,
            projectId: ws.project.id,
            chapterId: `ch-${draftChapter}`,
            entityId: a.entityId,
            conflictType: a.conflictType,
            newTextQuote: a.newTextQuote,
            pastEvidenceQuote: a.pastEvidenceQuote,
            pastChapterNumber: a.pastChapterNumber,
            aiSuggestion: a.aiSuggestion,
            fixedSentence: a.fixedSentence,
            status: "UNRESOLVED" as AlertStatus,
          }));

        // Step B: apply extracted state changes to the store.
        const nextEntities = ws.entities.map((e) => ({ ...e }));
        const nextLogs = [...ws.stateLogs];
        for (const change of data.extractedChanges) {
          const idx = nextEntities.findIndex((e) => e.id === change.entityId);
          if (idx >= 0 && Object.keys(change.statePatch).length > 0) {
            const merged = {
              ...parseState(nextEntities[idx]),
              ...change.statePatch,
            };
            nextEntities[idx] = {
              ...nextEntities[idx],
              canonicalState: JSON.stringify(merged),
            };
          }
          nextLogs.push({
            id: `log-${Date.now()}-${change.entityId}`,
            entityId: change.entityId,
            chapterId: `ch-${draftChapter}`,
            chapterNumber: draftChapter,
            stateChange: change.stateChange,
            evidenceQuote: change.evidenceQuote,
          });
        }

        return {
          ...ws,
          entities: nextEntities,
          stateLogs: nextLogs,
          alerts: [...newAlerts, ...ws.alerts],
        };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed");
    } finally {
      setRunning(false);
    }
  }

  function setAlertStatus(alert: ConsistencyAlert, status: AlertStatus) {
    setWorkspace((ws) => {
      if (!ws) return ws;
      const nextAlerts = ws.alerts.map((a) =>
        a.id === alert.id ? { ...a, status } : a,
      );
      const nextLogs = [...ws.stateLogs];
      if (status === "INTENTIONAL_TWIST") {
        const entity = ws.entities.find((e) => e.id === alert.entityId);
        nextLogs.push({
          id: `log-twist-${Date.now()}`,
          entityId: alert.entityId,
          chapterId: alert.chapterId,
          chapterNumber: draftChapter,
          stateChange: `Ep ${draftChapter}: Intentional twist — ${
            entity?.name ?? "character"
          } deliberately feigned knowledge / lied (author-confirmed, not a plot hole).`,
          evidenceQuote: alert.newTextQuote,
        });
      }
      return { ...ws, alerts: nextAlerts, stateLogs: nextLogs };
    });
  }

  function applyFix(alert: ConsistencyAlert) {
    if (!alert.fixedSentence) return;
    const span = findQuote(draft, alert.newTextQuote);
    if (!span) {
      setError(
        "That sentence is no longer in the draft verbatim, so Apply Fix cannot replace it automatically. Copy the fix and edit manually.",
      );
      return;
    }
    setError(null);
    const nextDraft =
      draft.slice(0, span.start) +
      alert.fixedSentence +
      draft.slice(span.end);
    setSelectedEpisode("draft");
    setDraft(nextDraft);

    // Mark fixed + write the correction into the Story Bible timeline, then
    // pin that entity so the judge sees the state update immediately.
    setWorkspace((ws) => {
      if (!ws) return ws;
      const entity = ws.entities.find((e) => e.id === alert.entityId);
      return {
        ...ws,
        alerts: ws.alerts.map((a) =>
          a.id === alert.id ? { ...a, status: "FIXED" as AlertStatus } : a,
        ),
        stateLogs: [
          ...ws.stateLogs,
          {
            id: `log-fix-${Date.now()}`,
            entityId: alert.entityId,
            chapterId: alert.chapterId,
            chapterNumber: draftChapter,
            stateChange: `Ep ${draftChapter}: ${alert.conflictType} contradiction fixed in the draft — canon restored for ${
              entity?.name ?? "the entity"
            } (see corrected sentence).`,
            evidenceQuote: alert.fixedSentence ?? "",
          },
        ],
      };
    });
    setSelectedEntityId(alert.entityId);

    // Highlight the replaced sentence in the editor.
    window.setTimeout(() => {
      const el = draftRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(span.start, span.start + alert.fixedSentence!.length);
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      setDraftFlash(true);
      window.setTimeout(() => setDraftFlash(false), 1800);
    }, 80);
  }

  async function copyFix(alert: ConsistencyAlert) {
    try {
      await navigator.clipboard.writeText(
        alert.fixedSentence ?? alert.aiSuggestion,
      );
      setCopiedId(alert.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  }

  function resetDemo() {
    const fresh = seedWorkspaceFor(sample);
    setWorkspace(fresh);
    setDraft("");
    setExtracted([]);
    setEngineLabel(null);
    setEngineNote(null);
    setHasRun(false);
    setSelectedEpisode("draft");
    setSelectedEntityId(
      fresh.entities.find((e) => e.entityType === "CHARACTER")?.id ??
        fresh.entities[0]?.id ??
        "",
    );
    try {
      window.localStorage.removeItem(storageKey(sample));
    } catch {
      // ignore
    }
  }

  const filteredEntities = entities.filter(
    (e) => entityFilter === "ALL" || e.entityType === entityFilter,
  );
  const entityLogs = selectedEntity
    ? stateLogs
        .filter((l) => l.entityId === selectedEntity.id)
        .sort((a, b) => a.chapterNumber - b.chapterNumber)
    : [];

  return (
    <main className="min-h-screen">
      <TopBar />

      <div className="border-b border-[var(--color-night-line)] bg-[var(--color-night-soft)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="font-display text-2xl">
              {project.title}
              <span className="ml-3 align-middle font-sans text-xs font-semibold uppercase tracking-widest text-amber-500">
                Judge demo · no sign-up
              </span>
            </h1>
            <p className="mt-1 text-sm text-stone-400">
              {project.genre} · World rules: {project.worldRules}
            </p>
            <div
              className="mt-3 flex flex-wrap gap-2"
              role="tablist"
              aria-label="Sample story"
            >
              {SAMPLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => switchSample(s.id)}
                  aria-selected={sample === s.id}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                    sample === s.id
                      ? "bg-amber-600 text-white"
                      : "border border-stone-600 text-stone-300 hover:border-amber-500"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={resetDemo}
            className="rounded-full border border-stone-600 px-4 py-2 text-sm font-semibold text-stone-200 transition hover:border-amber-500 hover:text-amber-400"
          >
            Reset demo
          </button>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-3">
        {/* ---------- Left: Draft & Scanner ---------- */}
        <section aria-label="Draft and scanner" className="space-y-4">
          <h2 className="font-display text-xl text-amber-400">
            1 · Draft &amp; Scanner
          </h2>

          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Episodes"
          >
            {chapters.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedEpisode(c.chapterNumber)}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${
                  selectedEpisode === c.chapterNumber
                    ? "bg-amber-600 text-white"
                    : "border border-stone-600 text-stone-300 hover:border-amber-500"
                }`}
              >
                Ep {c.chapterNumber}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSelectedEpisode("draft")}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${
                selectedEpisode === "draft"
                  ? "bg-amber-600 text-white"
                  : "border border-amber-700 text-amber-400 hover:border-amber-500"
              }`}
            >
              New Draft
            </button>
          </div>

          {selectedEpisode !== "draft" ? (
            <article className="rounded-2xl border border-[var(--color-night-line)] bg-[var(--color-night-soft)] p-5">
              {chapters
                .filter((c) => c.chapterNumber === selectedEpisode)
                .map((c) => (
                  <div key={c.id}>
                    <h3 className="font-display text-lg">
                      Ep {c.chapterNumber}: {c.title}
                    </h3>
                    <p className="mt-1 text-xs uppercase tracking-widest text-stone-500">
                      {c.timelineMarker} · analyzed history (read-only)
                    </p>
                    <p className="mt-3 leading-relaxed text-stone-200">
                      {c.summary}
                    </p>
                    <blockquote className="mt-4 border-l-2 border-amber-700 pl-4 italic text-stone-400">
                      {c.rawText}
                    </blockquote>
                  </div>
                ))}
            </article>
          ) : (
            <div className="rounded-2xl border border-[var(--color-night-line)] bg-[var(--color-night-soft)] p-5">
              <label className="text-sm font-semibold text-stone-300">
                Draft chapter number
                <input
                  type="number"
                  min={1}
                  value={draftChapter}
                  onChange={(e) =>
                    setDraftChapter(Number(e.target.value) || 6)
                  }
                  className="ml-3 w-20 rounded-lg border border-stone-600 bg-[var(--color-night)] px-2 py-1 text-stone-100"
                />
              </label>
              <textarea
                ref={draftRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={12}
                placeholder="Paste your new episode draft here — English or 中文. LoreKeeper checks it against everything Ep 1–5 established."
                className={`mt-4 w-full rounded-xl border border-stone-600 bg-[var(--color-night)] p-4 leading-relaxed text-stone-100 placeholder:text-stone-500 focus:border-amber-500 focus:outline-none ${
                  draftFlash
                    ? "ring-2 ring-emerald-400 transition-shadow"
                    : ""
                }`}
              />
              <div className="mt-4 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(EPISODE_6_DRAFTS[sample]);
                    setDraftChapter(6);
                  }}
                  className="rounded-full border border-amber-700 px-5 py-3 font-semibold text-amber-400 transition hover:border-amber-500 hover:text-amber-300"
                >
                  Load Episode 6 Draft (With 3 Hidden Plot Holes)
                </button>
                <button
                  type="button"
                  onClick={runCheck}
                  disabled={running || !draft.trim()}
                  className="rounded-full bg-amber-600 px-5 py-3 font-semibold text-white transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {running ? "Checking lore…" : "Run Lore Consistency Check"}
                </button>
              </div>
              {engineLabel && (
                <p className="mt-3 text-xs leading-relaxed text-stone-500">
                  Engine:{" "}
                  <span className="font-semibold text-stone-300">
                    {engineLabel}
                  </span>
                  {engineNote ? (
                    <span className="block">{engineNote}</span>
                  ) : null}
                </p>
              )}
              {error && (
                <p className="mt-3 rounded-lg bg-red-950 px-3 py-2 text-sm text-red-300">
                  {error}
                </p>
              )}
            </div>
          )}
        </section>

        {/* ---------- Middle: Conflict Radar ---------- */}
        <section aria-label="Conflict radar" className="space-y-4">
          <h2 className="font-display text-xl text-amber-400">
            2 · Conflict Radar
            {unresolved.length > 0 && (
              <span className="ml-2 rounded-full bg-red-600 px-2.5 py-0.5 align-middle font-sans text-xs font-bold text-white">
                {unresolved.length} unresolved
              </span>
            )}
          </h2>

          {alerts.length === 0 && (
            <div className="rounded-2xl border border-dashed border-stone-700 p-6 text-center text-stone-400">
              {hasRun
                ? "No contradictions found. This draft respects the lore."
                : "Load the Episode 6 draft and run the check — three plot holes are hiding in it."}
            </div>
          )}

          {alerts.map((alert) => {
            const entity = entities.find((e) => e.id === alert.entityId);
            const canApply =
              alert.status === "UNRESOLVED" &&
              !!alert.fixedSentence &&
              !!findQuote(draft, alert.newTextQuote);
            return (
              <article
                key={alert.id}
                className={`rounded-2xl border p-5 ${
                  alert.status === "UNRESOLVED"
                    ? "border-red-900 bg-red-950/30"
                    : alert.status === "FIXED"
                      ? "border-emerald-800 bg-emerald-950/30"
                      : "border-[var(--color-night-line)] bg-[var(--color-night-soft)] opacity-80"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white ${
                      alert.status === "FIXED" ? "bg-emerald-600" : "bg-red-600"
                    }`}
                  >
                    {alert.conflictType}
                  </span>
                  <span className="text-sm font-semibold text-stone-200">
                    {entity?.name ?? CONFLICT_LABEL[alert.conflictType]}
                  </span>
                  {alert.status !== "UNRESOLVED" && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        alert.status === "FIXED"
                          ? "bg-emerald-800 text-emerald-100"
                          : "bg-stone-700 text-stone-200"
                      }`}
                    >
                      {alert.status === "FIXED"
                        ? "✓ Fixed"
                        : "Intentional twist"}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-red-400">
                  New draft quote
                </p>
                <blockquote className="mt-1 rounded-lg bg-red-950/60 p-3 leading-relaxed text-red-100">
                  {alert.newTextQuote}
                </blockquote>

                <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-emerald-400">
                  Past canon evidence
                  <span className="ml-2 rounded-full bg-emerald-800 px-2 py-0.5 text-[11px] font-bold text-emerald-100">
                    Ep {alert.pastChapterNumber}
                  </span>
                </p>
                <blockquote className="mt-1 rounded-lg bg-emerald-950/60 p-3 leading-relaxed text-emerald-100">
                  {alert.pastEvidenceQuote}
                </blockquote>

                <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-amber-400">
                  Minimal fix suggestion
                </p>
                <p className="mt-1 leading-relaxed text-stone-200">
                  {alert.aiSuggestion}
                </p>
                {alert.fixedSentence && (
                  <>
                    <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-emerald-400">
                      Replacement sentence
                    </p>
                    <blockquote className="mt-1 rounded-lg bg-emerald-950/40 p-3 leading-relaxed text-emerald-100">
                      {alert.fixedSentence}
                    </blockquote>
                  </>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {alert.status === "UNRESOLVED" && (
                    <button
                      type="button"
                      onClick={() => applyFix(alert)}
                      disabled={!canApply}
                      title={
                        canApply
                          ? "Replace the contradictory sentence in the draft"
                          : alert.fixedSentence
                            ? "The quoted sentence is no longer in the draft verbatim"
                            : "No automatic replacement available for this alert"
                      }
                      className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Apply Fix
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => copyFix(alert)}
                    aria-label="Copy fix"
                    title="Copy the replacement sentence"
                    className="rounded-full border border-stone-600 px-3 py-1.5 text-sm font-semibold text-stone-200 transition hover:border-amber-500"
                  >
                    {copiedId === alert.id ? "Copied!" : "⧉ Copy Fix"}
                  </button>
                  {alert.status === "UNRESOLVED" && (
                    <button
                      type="button"
                      onClick={() =>
                        setAlertStatus(alert, "INTENTIONAL_TWIST")
                      }
                      className="rounded-full border border-amber-700 px-3 py-1.5 text-sm font-semibold text-amber-400 transition hover:border-amber-500"
                    >
                      Intentional Twist / Character Lying
                    </button>
                  )}
                </div>
              </article>
            );
          })}

          {extracted.length > 0 && (
            <div className="rounded-2xl border border-[var(--color-night-line)] bg-[var(--color-night-soft)] p-5">
              <h3 className="font-display text-lg text-amber-400">
                New state changes extracted
              </h3>
              <ul className="mt-3 space-y-3">
                {extracted.map((change, i) => (
                  <li
                    key={i}
                    className="text-sm leading-relaxed text-stone-300"
                  >
                    <strong className="text-stone-100">
                      {change.entityName}:
                    </strong>{" "}
                    {change.stateChange}
                    <span className="block italic text-stone-500">
                      “{change.evidenceQuote}”
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* ---------- Right: Story Bible ---------- */}
        <section aria-label="Live story bible" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl text-amber-400">
              3 · Live Story Bible
            </h2>
            <div
              className="flex overflow-hidden rounded-full border border-stone-600"
              role="tablist"
              aria-label="Story bible view"
            >
              {(["cards", "graph"] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => setBibleView(view)}
                  aria-selected={bibleView === view}
                  className={`px-4 py-1.5 text-sm font-semibold capitalize transition ${
                    bibleView === view
                      ? "bg-amber-600 text-white"
                      : "text-stone-300 hover:text-amber-400"
                  }`}
                >
                  {view}
                </button>
              ))}
            </div>
          </div>

          {/* Pinned timeline: always visible at the top of the column. */}
          {selectedEntity && (
            <div className="sticky top-4 z-10 max-h-[40vh] overflow-y-auto rounded-2xl border border-amber-800 bg-[var(--color-night-soft)] p-5 shadow-lg shadow-black/40">
              <p className="text-xs font-bold uppercase tracking-widest text-amber-500">
                {selectedEntity.entityType} · pinned timeline
              </p>
              <h3 className="font-display mt-1 text-lg">
                {selectedEntity.name} — state timeline
              </h3>
              {entityLogs.length === 0 ? (
                <p className="mt-3 text-sm text-stone-400">
                  No state changes recorded yet.
                </p>
              ) : (
                <ol className="mt-4 space-y-4">
                  {entityLogs.map((log) => (
                    <li
                      key={log.id}
                      className="border-l-2 border-amber-800 pl-4"
                    >
                      <span className="rounded-full bg-amber-900 px-2 py-0.5 text-xs font-bold text-amber-200">
                        Ep {log.chapterNumber}
                      </span>
                      <p className="mt-1.5 leading-relaxed text-stone-200">
                        {log.stateChange}
                      </p>
                      <p className="mt-1 text-sm italic text-stone-500">
                        “{log.evidenceQuote}”
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}

          {bibleView === "graph" ? (
            <RelationshipGraph
              entities={entities}
              selectedEntityId={selectedEntityId}
              onSelect={setSelectedEntityId}
            />
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {(
                  ["ALL", "CHARACTER", "ITEM", "SECRET", "LOCATION"] as const
                ).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setEntityFilter(f)}
                    className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${
                      entityFilter === f
                        ? "bg-amber-600 text-white"
                        : "border border-stone-600 text-stone-300 hover:border-amber-500"
                    }`}
                  >
                    {f === "ALL"
                      ? "All"
                      : f.charAt(0) + f.slice(1).toLowerCase() + "s"}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {filteredEntities.map((entity) => {
                  const state = parseState(entity);
                  const headline =
                    (state.injury as string) ||
                    (state.holder ? `Held by ${state.holder as string}` : "") ||
                    (state.belief as string) ||
                    (state.secret as string) ||
                    (state.role as string) ||
                    (state.note as string) ||
                    "";
                  return (
                    <button
                      key={entity.id}
                      type="button"
                      onClick={() => setSelectedEntityId(entity.id)}
                      className={`block w-full rounded-2xl border p-4 text-left transition ${
                        selectedEntityId === entity.id
                          ? "border-amber-600 bg-[var(--color-night-soft)]"
                          : "border-[var(--color-night-line)] bg-[var(--color-night-soft)] hover:border-amber-800"
                      }`}
                    >
                      <span className="text-xs font-bold uppercase tracking-widest text-amber-500">
                        {entity.entityType}
                      </span>
                      <span className="font-display block text-lg">
                        {entity.name}
                      </span>
                      {headline && (
                        <span className="mt-1 block text-sm leading-relaxed text-stone-400">
                          {headline}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="rounded-2xl border border-[var(--color-night-line)] bg-[var(--color-night-soft)] p-5">
            <h4 className="text-sm font-semibold uppercase tracking-widest text-amber-400">
              Who holds what · who knows what
            </h4>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-stone-300">
              {entities
                .filter((e) => e.entityType === "ITEM")
                .map((item) => {
                  const s = parseState(item);
                  return (
                    <li key={item.id}>
                      <strong className="text-stone-100">{item.name}</strong>{" "}
                      → held by{" "}
                      <strong className="text-amber-300">
                        {(s.holder as string) ?? "unknown"}
                      </strong>
                    </li>
                  );
                })}
              {entities
                .filter((e) => e.entityType === "SECRET")
                .map((secret) => {
                  const s = parseState(secret);
                  const knownBy = (s.knownBy as string[]) ?? [];
                  const unknownTo = (s.unknownTo as string[]) ?? [];
                  return (
                    <li key={secret.id}>
                      <strong className="text-stone-100">{secret.name}</strong>{" "}
                      → known by {knownBy.join(", ") || "no one"};{" "}
                      <span className="text-red-300">
                        not known by {unknownTo.join(", ") || "—"}
                      </span>
                    </li>
                  );
                })}
            </ul>
          </div>
        </section>
      </div>

      <footer className="border-t border-[var(--color-night-line)] py-8 text-center text-sm text-stone-500">
        Deployed on AWS Amplify Gen 3 · PostgreSQL + Auth backend ·
        Bedrock-ready analysis API
      </footer>
    </main>
  );
}
