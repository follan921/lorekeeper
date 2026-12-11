"use client";

import { useEffect, useMemo, useState } from "react";
import TopBar from "@/components/TopBar";
import { EPISODE_6_DRAFT, seedWorkspace } from "@/lib/seed";
import type {
  AlertStatus,
  AnalyzeResponse,
  ConsistencyAlert,
  EntityType,
  ExtractedChange,
  StoryEntity,
  WorkspaceState,
} from "@/lib/types";

const STORAGE_KEY = "lorekeeper-demo-v1";

const CONFLICT_LABEL: Record<string, string> = {
  PHYSICAL_STATE: "Physical state",
  ITEM_OWNERSHIP: "Item ownership",
  SECRET_LEAK: "Secret leak",
  TIMELINE: "Timeline",
};

function loadWorkspace(): WorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as WorkspaceState;
  } catch {
    // fall through to seed
  }
  return seedWorkspace();
}

function parseState(entity: StoryEntity): Record<string, unknown> {
  try {
    return JSON.parse(entity.canonicalState) as Record<string, unknown>;
  } catch {
    return { note: entity.canonicalState };
  }
}

export default function DemoPage() {
  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [selectedEpisode, setSelectedEpisode] = useState<number | "draft">("draft");
  const [draft, setDraft] = useState("");
  const [draftChapter, setDraftChapter] = useState(6);
  const [running, setRunning] = useState(false);
  const [engineNote, setEngineNote] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedChange[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [entityFilter, setEntityFilter] = useState<EntityType | "ALL">("ALL");
  const [selectedEntityId, setSelectedEntityId] = useState<string>("ent-julian");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [hasRun, setHasRun] = useState(false);

  useEffect(() => {
    setWorkspace(loadWorkspace());
  }, []);

  useEffect(() => {
    if (workspace) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
      } catch {
        // storage full/blocked: demo still works in-memory
      }
    }
  }, [workspace]);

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

  async function runCheck() {
    if (!workspace || !draft.trim()) return;
    setRunning(true);
    setError(null);
    try {
      const res = await fetch("/api/analyze-chapter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          worldRules: workspace.project.worldRules,
          entities: workspace.entities,
          stateLogs: workspace.stateLogs,
          chapters: workspace.chapters,
          chapterNumber: draftChapter,
          rawText: draft,
        }),
      });
      if (!res.ok) throw new Error(`Analysis failed (HTTP ${res.status})`);
      const data = (await res.json()) as AnalyzeResponse;
      setEngineNote(`${data.engine} engine — ${data.engineNote}`);
      setExtracted(data.extractedChanges);
      setHasRun(true);

      setWorkspace((ws) => {
        if (!ws) return ws;
        const existingKeys = new Set(
          ws.alerts.map((a) => `${a.conflictType}:${a.entityId}:${a.newTextQuote}`),
        );
        const newAlerts: ConsistencyAlert[] = data.alerts
          .filter(
            (a) =>
              !existingKeys.has(`${a.conflictType}:${a.entityId}:${a.newTextQuote}`),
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
            status: "UNRESOLVED" as AlertStatus,
          }));

        // Step B: apply extracted state changes to the local store.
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

  async function copyFix(alert: ConsistencyAlert) {
    try {
      await navigator.clipboard.writeText(alert.aiSuggestion);
      setCopiedId(alert.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  }

  function resetDemo() {
    const fresh = seedWorkspace();
    setWorkspace(fresh);
    setDraft("");
    setExtracted([]);
    setEngineNote(null);
    setHasRun(false);
    setSelectedEpisode("draft");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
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
              <span className="ml-3 align-middle text-xs font-sans font-semibold uppercase tracking-widest text-amber-500">
                Judge demo · no sign-up
              </span>
            </h1>
            <p className="mt-1 text-sm text-stone-400">
              {project.genre} · World rules: {project.worldRules}
            </p>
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

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Episodes">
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
                    <p className="mt-3 leading-relaxed text-stone-200">{c.summary}</p>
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
                  onChange={(e) => setDraftChapter(Number(e.target.value) || 6)}
                  className="ml-3 w-20 rounded-lg border border-stone-600 bg-[var(--color-night)] px-2 py-1 text-stone-100"
                />
              </label>
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={12}
                placeholder="Paste your new episode draft here — English or 中文. LoreKeeper checks it against everything Ep 1–5 established."
                className="mt-4 w-full rounded-xl border border-stone-600 bg-[var(--color-night)] p-4 leading-relaxed text-stone-100 placeholder:text-stone-500 focus:border-amber-500 focus:outline-none"
              />
              <div className="mt-4 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(EPISODE_6_DRAFT);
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
              {engineNote && (
                <p className="mt-3 text-xs leading-relaxed text-stone-500">
                  Engine: {engineNote}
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
            return (
              <article
                key={alert.id}
                className={`rounded-2xl border p-5 ${
                  alert.status === "UNRESOLVED"
                    ? "border-red-900 bg-red-950/30"
                    : "border-[var(--color-night-line)] bg-[var(--color-night-soft)] opacity-80"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
                    {alert.conflictType}
                  </span>
                  <span className="text-sm font-semibold text-stone-200">
                    {entity?.name ?? CONFLICT_LABEL[alert.conflictType]}
                  </span>
                  {alert.status !== "UNRESOLVED" && (
                    <span className="rounded-full bg-stone-700 px-2.5 py-0.5 text-xs font-semibold text-stone-200">
                      {alert.status === "FIXED" ? "Fixed" : "Intentional twist"}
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

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => copyFix(alert)}
                    className="rounded-full border border-stone-600 px-3 py-1.5 text-sm font-semibold text-stone-200 transition hover:border-amber-500"
                  >
                    {copiedId === alert.id ? "Copied!" : "Copy Fix"}
                  </button>
                  {alert.status === "UNRESOLVED" && (
                    <>
                      <button
                        type="button"
                        onClick={() => setAlertStatus(alert, "INTENTIONAL_TWIST")}
                        className="rounded-full border border-amber-700 px-3 py-1.5 text-sm font-semibold text-amber-400 transition hover:border-amber-500"
                      >
                        Intentional Twist / Character Lying
                      </button>
                      <button
                        type="button"
                        onClick={() => setAlertStatus(alert, "FIXED")}
                        className="rounded-full border border-emerald-800 px-3 py-1.5 text-sm font-semibold text-emerald-400 transition hover:border-emerald-500"
                      >
                        Mark Fixed
                      </button>
                    </>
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
                  <li key={i} className="text-sm leading-relaxed text-stone-300">
                    <strong className="text-stone-100">{change.entityName}:</strong>{" "}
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
          <h2 className="font-display text-xl text-amber-400">
            3 · Live Story Bible
          </h2>

          <div className="flex flex-wrap gap-2">
            {(["ALL", "CHARACTER", "ITEM", "SECRET", "LOCATION"] as const).map(
              (f) => (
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
                  {f === "ALL" ? "All" : f.charAt(0) + f.slice(1).toLowerCase() + "s"}
                </button>
              ),
            )}
          </div>

          <div className="space-y-3">
            {filteredEntities.map((entity) => {
              const state = parseState(entity);
              const headline =
                (state.injury as string) ||
                (state.holder
                  ? `Held by ${state.holder as string}`
                  : "") ||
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
                  <span className="font-display block text-lg">{entity.name}</span>
                  {headline && (
                    <span className="mt-1 block text-sm leading-relaxed text-stone-400">
                      {headline}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {selectedEntity && (
            <div className="rounded-2xl border border-[var(--color-night-line)] bg-[var(--color-night-soft)] p-5">
              <h3 className="font-display text-lg">
                {selectedEntity.name} — state timeline
              </h3>
              {entityLogs.length === 0 ? (
                <p className="mt-3 text-sm text-stone-400">
                  No state changes recorded yet.
                </p>
              ) : (
                <ol className="mt-4 space-y-4">
                  {entityLogs.map((log) => (
                    <li key={log.id} className="border-l-2 border-amber-800 pl-4">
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

              <h4 className="mt-6 text-sm font-semibold uppercase tracking-widest text-amber-400">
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
          )}
        </section>
      </div>

      <footer className="border-t border-[var(--color-night-line)] py-8 text-center text-sm text-stone-500">
        Demo workspace runs locally in your browser (localStorage). On AWS
        Amplify, projects persist in PostgreSQL Data behind Amplify Auth.
      </footer>
    </main>
  );
}
