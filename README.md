# LoreKeeper — Zero-Manual Story Consistency & Worldbuilding State Machine

**AWS Builder Center "Amplify Your Ideas" hackathon entry · Category: #personal-expression**

LoreKeeper is a web app for novelists, short-drama scriptwriters, and game
narrative designers. It automatically tracks story facts — character
injuries, item ownership, secret identities, timeline — across episodes
without manual wiki entry, and catches plot holes ("eating one's own lore")
in newly pasted drafts, with exact evidence quotes from both the new draft
and past canon.

## AWS Agent Toolkit proof

This project was built with the **AWS Agent Toolkit** `aws-amplify` skill
installed at [`.agent/skills/aws-amplify/`](.agent/skills/aws-amplify/)
(SKILL.md + references, committed in this repo). Installation details,
tool versions, and the exact commands used are recorded in
[`AGENT_TOOLKIT_PROOF.md`](AGENT_TOOLKIT_PROOF.md).

## Judge demo (no sign-up, 5 seconds)

1. Open the landing page and click **Launch Judge Demo (No Sign-Up)**.
2. The workspace opens pre-seeded with **_The Forged Crown_**: five
   already-analyzed episodes, a live story bible, and state timelines.
3. Click **Load Episode 6 Draft (With 3 Hidden Plot Holes)**, then
   **Run Lore Consistency Check**.
4. Three alerts appear, each with the new-draft quote, the past canon
   evidence with its episode badge, and a minimal fix:
   - `PHYSICAL_STATE` — Julian draws a broadsword with his right hand
     (Ep 3: that arm was shattered and splinted).
   - `ITEM_OWNERSHIP` — the Royal Signet Ring glints on Julian's finger
     (Ep 4: Lady Evelyn Vance stole it).
   - `SECRET_LEAK` — Captain Mira kneels and whispers "Your Highness"
     (Ep 5: she believes he is a commoner blacksmith).
5. Mark any alert **Intentional Twist / Character Lying** and it is written
   into the entity's state timeline instead of nagging forever.

Drafts can be pasted in **English or 中文**; the workbench UI stays in English.

## Who it's for

Serial storytellers whose canon outgrows their memory: web-novel authors
publishing daily chapters, short-drama writers shipping 60+ episodes, and
game narrative designers keeping quest state consistent. The specific user
is the writer at 1 a.m. who cannot remember whether the ring was stolen in
Ep 4 or Ep 40 — LoreKeeper remembers, and proves it with quotes.

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        Landing[Landing page] --> Demo[Three-column workbench]
        Demo -->|POST /api/analyze-chapter| API
        Demo --> LocalStore[(Local store<br/>seed + localStorage)]
    end
    subgraph "Next.js server (Amplify hosting)"
        API[analyze-chapter route]
        API -->|1. BEDROCK_MODEL_ID set| Bedrock[Amazon Bedrock<br/>Converse API]
        API -->|2. LLM_API_KEY set| LLM[OpenAI-compatible<br/>LLM endpoint]
        API -->|3. default, zero keys| Engine[Built-in local<br/>consistency engine]
    end
    subgraph "AWS Amplify Gen 3 backend (on deploy)"
        Auth[Amplify Auth<br/>email + password]
        PG[(PostgreSQL Data<br/>5 tables, RLS policies)]
    end
    Demo -.->|signed-in projects| PG
    Auth -.-> PG
```

### What runs where — honestly

| Piece | Judge demo / local run | On Amplify deploy |
|---|---|---|
| Workbench UI | Next.js, fully working | Same, hosted on Amplify (Basic/free plan) |
| Demo data | Seeded in code (`src/lib/seed.ts`), persisted to `localStorage` | Same seed; demo project can also be stored as `is_demo` rows |
| Consistency check | Built-in local engine (default) | Bedrock / LLM if configured, else local engine |
| Accounts | "Sign In / My Projects" explains the flow; never blocks the demo | Amplify Auth (email + password) |
| Project storage | Browser `localStorage` | PostgreSQL Data (`migrations/`), owner-only via RLS |

The app runs **fully standalone** with no AWS account, no database, and no
API keys: `npm run build && npm start`. Amplify backend definitions
(`amplify.jsonc` + `migrations/`) provision Auth and PostgreSQL Data when
deployed with `aws amplifygen3 deploy`.

## Local setup

Requirements: Node.js >= 22.12 (developed on v24), npm.

```bash
npm install
npm run dev        # http://localhost:3000
# or production:
npm run build
npm start
```

No environment variables are needed for the demo. See `.env.example` for the
optional cloud model providers.

## The analyze endpoint: Bedrock vs LLM vs local engine

`POST /api/analyze-chapter` accepts
`{ worldRules, entities, stateLogs, chapters, chapterNumber, rawText }` and
returns strict JSON: `alerts` (Step A, conflict detection) and
`extractedChanges` (Step B, incremental state extraction), plus an `engine`
field labeling which provider actually ran.

Provider order:

1. **Amazon Bedrock Converse API** — when `BEDROCK_MODEL_ID` is set (e.g.
   `amazon.nova-lite-v1:0` or `anthropic.claude-3-haiku-20240307-v1:0`) and
   AWS credentials with Bedrock model access are available. On Amplify, the
   environment role supplies credentials; enable model access in the Bedrock
   console first, and grant the role `bedrock:InvokeModel`. No keys in code.
2. **`LLM_API_KEY`** — any OpenAI-compatible chat endpoint
   (`LLM_API_URL`, `LLM_MODEL` overridable), when the key is set. On Amplify,
   store it as a secret: `aws amplifygen3 var set LLM_API_KEY --secret`.
3. **Built-in local consistency engine** (default, zero keys) — a genuine
   deterministic analyzer in `src/lib/engine.ts`. It parses each entity's
   canonical state into typed facts (unusable injured limbs, current item
   holders, who does/does not know each secret, latest timeline marker),
   splits the draft into sentences, and scans for contradictions using
   English and Chinese action patterns: injured characters using the injured
   limb as an instrument, non-holders displaying items, uninformed
   characters revealing secrets, timeline regressions. It also extracts new
   state changes (transfers, thefts, secrets learned, healing).

If a configured cloud provider fails, the route falls back to the local
engine and says so in `engineNote` — the demo never dead-ends.

### Honest limits

- The local engine is pattern/state-based. It understands named entities
  and common action phrasings in English and Chinese; coreference is a
  nearest-name heuristic, and Chinese drafts without English names are
  attributed to the single injured/uninformed character when unambiguous.
  It will miss subtle contradictions a human editor or a frontier model
  would catch. It is a safety net, not a substitute for an editor.
- Bedrock requires model access to be enabled in the account/region; that
  is an account-owner step, documented above.
- Demo episode summaries and quotes are original seed fiction written for
  this entry; there are no fabricated reviews, users, or statistics.

## Data schema (Amplify PostgreSQL Data)

Defined in `migrations/20261211000000_lorekeeper_schema.sql` (ordered SQL
migrations per Amplify Gen 3; tables in `public`, grants + RLS + policies in
the same file). TypeScript mirrors live in `src/lib/types.ts`.

| Table | Key fields |
|---|---|
| `story_projects` | `id`, `title`, `genre`, `world_rules`, `is_demo`, `owner` |
| `chapters` | `id`, `project_id` FK, `chapter_number`, `title`, `raw_text`, `summary`, `timeline_marker` |
| `story_entities` | `id`, `project_id` FK, `name`, `entity_type` (`CHARACTER`/`ITEM`/`LOCATION`/`SECRET`), `canonical_state` (JSON string) |
| `entity_state_logs` | `id`, `entity_id` FK, `chapter_id` FK, `chapter_number`, `state_change`, `evidence_quote` |
| `consistency_alerts` | `id`, `project_id`/`chapter_id`/`entity_id` FKs, `conflict_type` (`ITEM_OWNERSHIP`/`PHYSICAL_STATE`/`SECRET_LEAK`/`TIMELINE`), `new_text_quote`, `past_evidence_quote`, `past_chapter_number`, `ai_suggestion`, `status` (`UNRESOLVED`/`FIXED`/`INTENTIONAL_TWIST`) |

Row-level security: demo projects (`is_demo = true`) are world-readable so
judges need no account; private projects are readable/writable only by
their owner (`auth.uid()` policies).

## Deploying on AWS Amplify Gen 3 (free tier)

Prerequisites: AWS CLI >= 2.43.0 with credentials for the account that will
own the app, Node.js >= 22.12.

```bash
# 1. Verify credentials and create the app (name becomes the amplify.app URL)
aws amplifygen3 app list
aws amplifygen3 create --name lorekeeper

# 2. Preview deploy: creates the backend (PostgreSQL + Auth) from
#    amplify.jsonc and applies migrations/ in the same deployment.
aws amplifygen3 deploy

# 3. Optional: enable Bedrock analysis (after enabling model access)
aws amplifygen3 var set BEDROCK_MODEL_ID amazon.nova-lite-v1:0

# 4. Production, after checking the preview URL:
aws amplifygen3 deploy -e production
```

The Amplify skill used to structure this app is installed at
`.agent/skills/aws-amplify/`; see `AGENT_TOOLKIT_PROOF.md` for the
installation record. Take the live URL from the CLI's `Visit:` output.

## Estimated monthly cost (Amplify free tier)

| Item | Cost |
|---|---|
| Amplify hosting (Basic/free plan) | **$0** — the Basic plan pauses compute/backends at its allowance and has no overage option, so it cannot bill beyond $0 |
| PostgreSQL Data + Auth (backend, Basic plan) | **$0** within the Basic plan allowance |
| Judge demo consistency checks (local engine) | **$0** — no model calls |
| Amazon Bedrock (only if `BEDROCK_MODEL_ID` is set) | Pay-per-token, **outside** the free tier. One check sends roughly 1,500–3,000 input tokens (canon + draft) and returns a few hundred output tokens; multiply by the chosen model's per-token price in the Bedrock pricing page for your region. Even 1,000 checks/month is a small, bounded number of tokens — but it is not $0, which is why the demo defaults to the local engine. |

Total for the hackathon demo as submitted: **$0/month**.

## Project structure

```
src/app/page.tsx                  Landing page + Judge Demo CTA
src/app/demo/page.tsx             Three-column workbench (client)
src/app/api/analyze-chapter/      Analysis endpoint (provider routing)
src/components/TopBar.tsx         Header + Sign In / My Projects
src/lib/types.ts                  Data models (mirror the SQL schema)
src/lib/seed.ts                   "The Forged Crown" demo dataset
src/lib/engine.ts                 Built-in local consistency engine
src/lib/providers.ts              Bedrock / LLM provider clients
amplify.jsonc                     Amplify Gen 3 app + backend config
migrations/                       PostgreSQL schema (RLS included)
AGENT_TOOLKIT_PROOF.md            Amplify skill installation proof
.agent/skills/aws-amplify/        Installed AWS Agent Toolkit skill
```
