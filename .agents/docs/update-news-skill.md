---
type: doc
title: "Update News Skill — Obsolescence Management"
description: "The /update-news skill that updates stale claims in Quily's curated knowledge base"
status: done
ai_generated: true
created: 2026-03-19
updated: 2026-12-10
related_docs:
  - "rag-knowledge-base-workflow.md"
related_tasks: []
---

# Update News Skill

The [update-news skill](../../.claude/skills/update-news/SKILL.md) covers changes to roadmap, release and availability claims in curated knowledge-base content.

Quily retrieves individual chunks. A warning above an obsolete prediction can appear in a different chunk, and the warning itself can become obsolete. Edit the affected transcript passage directly when a claim is superseded. Preserve useful history as a dated summary and keep the original recording date and source URL. Put the latest confirmed state in a maintained custom reference, such as [Mainnet Status](../../docs/custom/Mainnet-Status-What-Is-Live.md).

The [March 2026 sharding ticket](../tickets/.done/2026-03-21-rag-outdated-sharding-sources.md) documents how detailed old forecasts outranked more recent sources despite the recency boost. [Issue #189](https://github.com/Quilibrium-Community/quily/issues/189) showed the same failure after a status note added in May became stale.

*Last updated: 2026-12-10*
