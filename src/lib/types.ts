// LoreKeeper data models.
// These mirror the Amplify PostgreSQL schema in
// migrations/20261211000000_lorekeeper_schema.sql one-to-one, so the same
// shapes are used by the local judge-demo store and by Amplify Data.

export type EntityType = "CHARACTER" | "ITEM" | "LOCATION" | "SECRET";

export type ConflictType =
  | "ITEM_OWNERSHIP"
  | "PHYSICAL_STATE"
  | "SECRET_LEAK"
  | "TIMELINE";

export type AlertStatus = "UNRESOLVED" | "FIXED" | "INTENTIONAL_TWIST";

export interface StoryProject {
  id: string;
  title: string;
  genre: string;
  worldRules: string;
  isDemo: boolean;
  owner?: string | null;
}

export interface Chapter {
  id: string;
  projectId: string;
  chapterNumber: number;
  title: string;
  rawText: string;
  summary: string;
  timelineMarker: string;
}

export interface StoryEntity {
  id: string;
  projectId: string;
  name: string;
  entityType: EntityType;
  /** JSON string representing current canonical truth. */
  canonicalState: string;
}

export interface EntityStateLog {
  id: string;
  entityId: string;
  chapterId: string;
  chapterNumber: number;
  stateChange: string;
  evidenceQuote: string;
}

export interface ConsistencyAlert {
  id: string;
  projectId: string;
  chapterId: string;
  entityId: string;
  conflictType: ConflictType;
  newTextQuote: string;
  pastEvidenceQuote: string;
  pastChapterNumber: number;
  aiSuggestion: string;
  /** Concrete replacement sentence for one-click Apply Fix, when derivable. */
  fixedSentence?: string;
  status: AlertStatus;
}

/** Shape returned by POST /api/analyze-chapter (Step A). */
export interface DetectedAlert {
  conflictType: ConflictType;
  entityName: string;
  entityId: string;
  newTextQuote: string;
  pastEvidenceQuote: string;
  pastChapterNumber: number;
  aiSuggestion: string;
  /** Concrete replacement sentence for one-click Apply Fix, when derivable. */
  fixedSentence?: string;
}

/** Shape returned by POST /api/analyze-chapter (Step B). */
export interface ExtractedChange {
  entityName: string;
  entityId: string;
  stateChange: string;
  evidenceQuote: string;
  /** Partial canonical-state patch to merge into the entity. */
  statePatch: Record<string, unknown>;
}

export type AnalyzeEngine = "bedrock" | "llm" | "local";

export interface AnalyzeResponse {
  engine: AnalyzeEngine;
  engineNote: string;
  alerts: DetectedAlert[];
  extractedChanges: ExtractedChange[];
}

export interface WorkspaceState {
  project: StoryProject;
  chapters: Chapter[];
  entities: StoryEntity[];
  stateLogs: EntityStateLog[];
  alerts: ConsistencyAlert[];
}
