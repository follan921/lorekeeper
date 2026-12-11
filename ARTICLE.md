# LoreKeeper: A Zero-Manual Story State Machine Built with AWS Amplify

**Live App:** https://lorekeeper.amplify.app/
**GitHub Repository:** https://github.com/follan921/lorekeeper
**Demo Video:** [YouTube link to be added]
**Category:** #personal-expression

## Overview of the Build
**LoreKeeper** is an AI-powered consistency checker and dynamic story bible built for serial fiction writers, short-drama scriptwriters, and indie game narrative designers. Instead of forcing creators to manually maintain static wiki pages, LoreKeeper acts as a **zero-manual story state machine**: writers simply paste a new chapter or episode draft, and the app automatically extracts factual state changes (character injuries, item ownership, secret identities, and timeline markers), persists them in **AWS Amplify PostgreSQL**, and flags continuity contradictions ("plot holes") against earlier episodes with exact quote-by-quote evidence.

To make evaluation effortless, the live app includes a **1-Click Judge Demo Mode** pre-loaded with a five-episode drama (*The Forged Crown*) and a sixth test draft containing three hidden continuity errors. The checker supports both English and Chinese drafts, and the analysis endpoint runs on Amazon Bedrock when configured, with a built-in local consistency engine as a zero-cost fallback so the demo never depends on an API key.

## Why It Matters & The Problem It Solves
Long-form creators working under tight serialization schedules—such as daily web-novel authors or fast-paced short-drama writers—frequently lose track of minor details established dozens of episodes earlier. A character whose right arm was shattered in Episode 3 suddenly wields a broadsword in Episode 6, or a stolen heirloom reappears without explanation. Existing tools like Notion or World Anvil require heavy manual data entry that writers abandon under deadline pressure, while dumping an entire manuscript into a generic chatbot lacks structured state tracking and often misses subtle factual drifts. LoreKeeper solves this by turning narrative continuity into structured, queryable relational data without adding friction to the writing workflow.

## My "Aha!" Moment During the Build
Initially, I considered passing the entire manuscript history into an LLM context window every time a user checked a new chapter. I quickly realized this approach was slow, expensive in tokens, and prone to "lost-in-the-middle" hallucinations as stories grew longer.

The breakthrough came when I restructured the architecture around **Amplify's PostgreSQL relational data layer**: instead of re-reading raw chapters every time, the AI performs two lightweight, focused tasks—comparing a new draft strictly against each entity's `canonicalState` JSON in PostgreSQL, and appending verified changes to an `EntityStateLog` timeline. Adding an **"Intentional Twist / Character Lying"** button on conflict alerts was another key insight: in storytelling, not every contradiction is a mistake, so letting writers mark deliberate deception turns a potential false alarm into tracked narrative metadata.

## Helpful Tip & Community Resource
Using the **AWS Agent Toolkit with the `aws-amplify` skill** (`aws agent-toolkit add-skill --skill-name aws-amplify`) dramatically accelerated backend setup. The official AWS Builder Center guide *"How to build and deploy a full-stack app with AWS Amplify"* helped me structure the Gen 3 PostgreSQL schema, row-level access rules, and preview-to-production deployment workflow cleanly without fighting manual infrastructure configuration.

## What I Learned & What I Would Do Differently
I learned that the best AI developer tools minimize user setup—designing the **1-Click Judge Demo** and zero-manual state extraction forced me to keep the data model laser-focused on `StoryEntity`, `EntityStateLog`, and `ConsistencyAlert`. If I were to expand LoreKeeper further, I would add batch `.epub` / `.docx` manuscript ingestion for authors importing existing 100-chapter backlogs and collaborative comment threads for multi-writer script rooms.

## Running Cost Breakdown
LoreKeeper is engineered to run at **$0/month on the AWS Amplify Free Tier** during development and judging:
- **Hosting, Auth & PostgreSQL Database:** $0.00/month under the AWS Amplify Basic/Free Tier plan.
- **AI Inference (Amazon Bedrock / Nova Lite or Haiku):** ~$0.001 to $0.003 per chapter analysis (roughly $0.30 for a full 100-episode series), protected with basic request rate limiting on the demo endpoint. The built-in local fallback engine keeps the public judge demo at $0.
