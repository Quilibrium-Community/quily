---
name: update-news
description: Find and mark obsolete information across community docs, Discord announcements, and livestream transcripts when news changes. Supports annotating, updating, or deleting outdated content so the bot surfaces the most current information.
allowed-tools:
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - Bash
  - AskUserQuestion
user-invocable: true
---

# Update News Skill

Use this workflow when a roadmap, release, feature name, or availability claim in Quily's knowledge base has changed.

1. Establish what changed from a dated primary source or a maintainer-confirmed status reference. Check the report's actual citations and search for the obsolete wording and related terms across the corpus.
2. Update the maintained page under `docs/custom/`. Keep completed milestones, pending capabilities, and any confirmed release date together in the passage that answers the question. Update the edit date on that custom page.
3. Edit the affected passages directly in `docs/transcriptions/`. Remove obsolete ETAs, superseded checklists, and stale status notes. When the original plan has historical value, summarize it in the past tense with the recording date in the same paragraph. Keep technical explanations and link to the maintained status page. Preserve the transcript's frontmatter `date` and source URL.
4. Review the chunks produced by the real ingestion loader and splitter. A heading or blockquote can land in a different chunk from the claim. Repeat the date inside a retained time-sensitive passage whenever it would otherwise read as current on its own.
5. The updated text reaches Quily after RAG ingestion. The daily docs sync runs `yarn ingest run --clean` when it detects upstream changes. If a standalone refresh is needed, use the authorized ingestion workflow and verify that the old chunks are gone.

Official docs, Discord mirror files and `docs/custom/auto/` are synced from upstream. Correct their source upstream or cover the live status in a maintained custom page. Publication dates on archived announcements refer to the events they document.

*Last updated: 2026-12-10*
