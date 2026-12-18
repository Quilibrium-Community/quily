# Documentation Index

This is the main index for all documentation, bug reports, and task management.

## 📖 Documentation

- [Daily Recap Posting](docs/2026-03-24-daily-recap-posting.md)
- [Answer accuracy](docs/answer-accuracy.md)
- [Automated Documentation Sync Pipeline](docs/automated-docs-sync-pipeline.md)
- [Automated Versioning and Release System](docs/versioning-release-system.md)
- [Chat latency pipeline](docs/chat-latency-pipeline.md)
- [Cloudflare Turnstile Bot Protection](docs/cloudflare-turnstile-bot-protection.md)
- [Cloudflare Workers AI Reranker](docs/cloudflare-workers-ai-reranker.md)
- [Daily General Channel Recap](docs/daily-general-recap.md)
- [Discord Bot Architecture](docs/discord-bot-architecture.md)
- [Discord Knowledge Curation](docs/discord-knowledge-curation.md)
- [Knowledge Update Pipeline — Processing GitHub Issues into Docs](docs/knowledge-update-pipeline.md)
- [Model-Specific Instruction Handling](docs/model-specific-instruction-handling.md)
- [Production Debug Pipeline](docs/production-debug-pipeline.md)
- [QA Evaluation Harness](docs/qa-evaluation-harness.md)
- [RAG Knowledge Base Workflow](docs/rag-knowledge-base-workflow.md)
- [RAG Query Decomposition](docs/rag-query-decomposition.md)
- [System Prompt & Anti-Hallucination Strategy](docs/system-prompt-anti-hallucination.md)
- [Update News Skill](docs/update-news-skill.md)

### Features
- [Message text size follows the device](docs/features/message-text-size.md)
- [RAG Confidence Indicator](docs/features/rag-confidence-indicator.md)

## 🐛📋 Tickets

🐛 bug &nbsp;&nbsp; 📋 task

### In Progress

- 🐛 [Bot presents outdated docs as current news](tickets/2026-08-11-latest-news-recency-workflow.md)
- 📋 [Writer Mode - Design Spec](tickets/2026-03-30-writer-mode-design.md)
- 📋 [Writer Mode Implementation Plan](tickets/2026-03-30-writer-mode-plan.md)
- 📋 [Feature Request: Citation-Free Response Mode](tickets/2026-04-13-nosources-flag-feature.md)
- 📋 [Stale / invalid Discord message IDs in source citations](tickets/2026-06-20-stale-discord-citation-links.md)
- 📋 [Ottimizzazione latenza /api/chat (Quily) — Implementation Plan](tickets/2026-07-10-chat-latency-optimization.md)
- 📋 [Publish Quily as a Farcaster / HyperSnap Mini App](tickets/2026-07-10-publish-farcaster-hypersnap-miniapp.md)
- 📋 [Chat latency round 2 — port the newer Kaya wins (2026-07-11)](tickets/2026-07-11-latency-round-2-from-kaya.md)
- 📋 [Harden sync-docs against silent local doc loss](tickets/2026-07-29-harden-sync-docs-drift-detection.md)
- 📋 [Two-axis prompt rework: stop refusing adjacent questions](tickets/2026-07-29-quily-two-axis-prompt-rework.md)
- 📋 [Provocation handling: replace the one-line jailbreak rule](tickets/2026-08-22-provocation-handling-rework.md)
- 📋 [Curate Discord knowledge from Cassie and Black Swan](tickets/2026-11-23-prd-discord-knowledge-curation.md)
- 📋 [Fix wrong answers on follow-up questions and confident gap-filling](tickets/2026-11-26-follow-up-retrieval-and-grounding.md)
- 📋 [Report incorrect answers from web chat](tickets/2026-12-14-web-answer-feedback.md)
- 📋 [Mobile navigation, conversation search and settings](tickets/2026-12-17-mobile-navigation.md)
- 📋 [Add Self-Review / Fact Check Button to Bot Replies](tickets/self-review-fact-check-button.md)
- 📋 [Add Web Fetching Capability to Chatbot](tickets/web-fetching-capability.md)
- 📋 [Cross-Reference Verification Against Source Docs](tickets/cross-reference-verification.md)
- 📋 [Discord Follow-Up Questions Dropdown](tickets/discord-followup-dropdown.md)
- 📋 [Implement AI-Powered Chat Renaming Feature](tickets/ai-chat-renaming-feature.md)
- 📋 [Implement Data Export/Import Feature](tickets/data-export-import-feature.md)
- 📋 [Implement File Upload & Chat Attachments](tickets/file-upload-chat-attachments.md)
- 📋 [Implement Image Support in RAG Responses](tickets/rag-image-support.md)
- 📋 [Query-Failure Logging → Automatic Doc Gap Detection](tickets/query-failure-logging.md)
- 📋 [User Profile Avatar Upload](tickets/user-profile-avatar.md)

### Open

- 🐛 [Bot behavior bugs from Discord thread (issues #83, #84)](tickets/.open/2026-06-03-bot-behavior-url-false-positive-and-issue-refusal.md)
- 🐛 [sync-docs: locally deleted docs are never detected or restored](tickets/.open/2026-07-29-sync-docs-silent-file-loss.md)
- 🐛 [ingest:status and --clean read a truncated file list once the table exceeds 1000 rows](tickets/.open/2026-09-03-ingest-status-truncated-by-postgrest-row-cap.md)
- 🐛 [Bot invents Quorum native app install links](tickets/.open/2026-11-22-quorum-install-link-hallucination.md)
- 📋 [Keep the knowledge base current with the v2.1.0.25 post-quantum migration](tickets/.open/2026-08-23-stale-crypto-docs-after-pqc-migration.md)
- 📋 [Investigate why Quily started emitting drafting text in answers](tickets/.open/2026-11-22-investigate-upstream-drafting-leaks.md)
- 📋 [Extract more context from the reviewed Discord archive](tickets/.open/2026-11-23-discord-editorial-second-pass.md)
- 📋 [Evaluate moving query embeddings off bge-m3 to a model with more providers](tickets/.open/2026-12-11-embedding-model-with-more-providers.md)

## ✅ Completed Tickets

- 🐛 [RAG retrieval surfaces outdated sharding/milestone info despite recency improvements](tickets/.done/2026-03-21-rag-outdated-sharding-sources.md)
- 🐛 [Broad-query retrieval collapse](tickets/.done/2026-08-11-broad-query-retrieval-collapse.md)
- 🐛 [All scheduled workflows failing after Yarn Berry migration](tickets/.done/2026-08-11-ci-broken-after-yarn-berry-migration.md)
- 🐛 [Discord bot answers real questions with a bare 👀](tickets/.done/2026-09-08-empty-model-replies-surface-as-eyes-emoji.md)
- 🐛 [Bot occasionally leaks internal reasoning text into visible answers](tickets/.done/2026-11-22-reasoning-text-leaks-into-answers.md)
- 🐛 [Sidebar Scroll Snaps Back When Collapsible Nav Items Change Height](tickets/.done/sidebar-scroll-snapback-collapsible-nav.md)
- 🐛 [Turnstile Token Reuse Causes Verification Failure](tickets/.done/turnstile-token-reuse-verification-failure.md)
- 📋 [Design: Discord Bot Integration for Quily](tickets/.done/2026-03-17-discord-bot-design.md)
- 📋 [Discord Bot Integration — Implementation Plan](tickets/.done/2026-03-17-discord-bot-plan.md)
- 📋 [Discord Announcements Scraper Implementation Plan](tickets/.done/2026-03-18-discord-announcements-scraper.md)
- 📋 [Add discord_announcement to RAG temporal query logic](tickets/.done/2026-03-18-retriever-discord-announcement-support.md)
- 📋 [Auto-Correction GitHub Issues — Implementation Plan](tickets/.done/2026-03-19-auto-correction-issues-plan.md)
- 📋 [Auto-Correction GitHub Issues — Design Spec](tickets/.done/2026-03-19-auto-correction-issues.md)
- 📋 [Daily General Channel Recap — Implementation Plan](tickets/.done/2026-03-19-daily-general-recap-plan.md)
- 📋 [Daily General Channel Recap](tickets/.done/2026-03-19-daily-general-recap.md)
- 📋 [Issue-to-Knowledge Pipeline Implementation Plan](tickets/.done/2026-03-19-issue-to-knowledge-pipeline-plan.md)
- 📋 [Automated Issue-to-Knowledge Pipeline](tickets/.done/2026-03-19-issue-to-knowledge-pipeline.md)
- 📋 [Process Issues Skill](tickets/.done/2026-03-19-process-issues-skill.md)
- 📋 [Repo Transfer: lamat1111 → Quilibrium-Community](tickets/.done/2026-03-20-repo-transfer-to-org.md)
- 📋 [RAG Confidence Indicator — Implementation Plan](tickets/.done/2026-03-22-rag-confidence-indicator-plan.md)
- 📋 [RAG Confidence Indicator](tickets/.done/2026-03-22-rag-confidence-indicator.md)
- 📋 [Monorepo Integration for Release Context](tickets/.done/2026-03-23-monorepo-integration.md)
- 📋 [Monorepo Release Sync — Design Spec](tickets/.done/2026-03-23-monorepo-release-sync-design.md)
- 📋 [Monorepo Release Sync — Implementation Plan](tickets/.done/2026-03-23-monorepo-release-sync-plan.md)
- 📋 [Real-time Network Health Data Storage](tickets/.done/2026-03-23-network-health-data-storage.md)
- 📋 [Daily Recap Posting — Implementation Plan](tickets/.done/2026-03-24-daily-recap-posting-plan.md)
- 📋 [Design Spec: Automated Daily Recap Posting](tickets/.done/2026-03-24-daily-recap-posting.md)
- 📋 [Task: Deduplicate Source Citations in Bot Responses](tickets/.done/2026-03-24-deduplicate-source-citations.md)
- 📋 [Design Spec: Multi-Channel Daily Digest](tickets/.done/2026-03-28-multi-channel-digest-design.md)
- 📋 [Multi-Channel Daily Digest Implementation Plan](tickets/.done/2026-03-28-multi-channel-digest-plan.md)
- 📋 [Writer Mode - Design Spec](tickets/.done/2026-03-30-writer-mode-design.md)
- 📋 [Writer Mode Implementation Plan](tickets/.done/2026-03-30-writer-mode-plan.md)
- 📋 [Writer Mode Refinement](tickets/.done/2026-03-30-writer-mode-refinement.md)
- 📋 [Tighten "Open GitHub Issue" Trigger in Bot System Prompt](tickets/.done/2026-05-31-tighten-issue-reporting-trigger.md)
- 📋 [Design Spec: Bug Reports Daily Digest](tickets/.done/2026-06-07-bug-reports-digest.md)
- 📋 [Ecosystem Projects → RAG Sync](tickets/.done/2026-06-11-ecosystem-projects-rag-sync.md)
- 📋 [Chat response regression checks](tickets/.done/2026-11-25-chat-response-regression-checks.md)
- 📋 [Quily chat interface](tickets/.done/2026-12-16-chat-interface.md)
- 📋 [Web chat image attachments](tickets/.done/2026-12-16-web-image-attachments.md)
- 📋 [Offer the fact-checking prompt for draft reviews](tickets/.done/2026-12-18-draft-fact-check-guide.md)
- 📋 [Add Conversational Context to RAG Retrieval](tickets/.done/rag-conversational-context-memory.md)
- 📋 [Add External Chutes API Key Option](tickets/.done/external-chutes-api-key-option.md)
- 📋 [Convert Settings Modal to Standalone Settings Page](tickets/.done/convert-settings-modal-to-page.md)
- 📋 [Discord Announcements Scraper with Automated RAG Ingestion](tickets/.done/discord-announcements-scraper.md)
- 📋 [Discord Bot — Remaining Manual Steps](tickets/.done/discord-bot-remaining-steps.md)
- 📋 [Harden /process-issues Skill](tickets/.done/automated-process-issues-cron.md)
- 📋 [Implement Automated Daily Documentation Sync via GitHub Actions](tickets/.done/automated-weekly-docs-sync.md)
- 📋 [Implement Cloudflare Workers AI Reranker](tickets/.done/implement-cloudflare-reranker.md)
- 📋 [Implement Conversation Search Modal](tickets/.done/conversation-search-modal.md)
- 📋 [Implement Dual Embedding Storage for OpenRouter and Chutes Providers](tickets/.done/dual-embedding-storage-openrouter-chutes.md)
- 📋 [Implement Follow-Up Question Suggestions](tickets/.done/follow-up-question-suggestions.md)
- 📋 [Implement Insufficient Credits Detection for Chutes and OpenRouter](tickets/.done/insufficient-credits-detection.md)
- 📋 [Implement Query Decomposition for Broad RAG Queries](tickets/.done/rag-query-decomposition.md)
- 📋 [PRD: Discord Bot Integration for Quily](tickets/.done/prd-discord-bot-integration.md)
- 📋 [Research: Consolidate to Single BGE-M3 Embedding Model](tickets/.done/research-unified-bge-m3-embedding.md)
- 📋 [Starred Chats and Chat Management UI](tickets/.done/starred-chats-management-ui.md)
- 📋 [User Profile Customization (Username)](tickets/.done/user-profile-customization.md)
- [Agent VPS deployment command rejected before execution](tickets/.done/2026-10-17-agent-vps-deployment-command-rejected.md)

## 🗃️ Archived Tickets

- 📋 [Improve Humor and Sarcasm Handling in Bot Responses](tickets/.archived/2026-04-13-improve-humor-sarcasm-handling.md)
- 📋 [Implement Jina Reranker as Free Alternative to Cohere](tickets/.archived/implement-jina-reranker.md)

## 📊 Reports

### Active Reports

- [Frontend UI & Styling Architecture](reports/2026-01-29_frontend-ui-styling-architecture.md)
- [Multilingual Support Analysis for RAG Chatbot](reports/2026-01-30_multilingual-rag-support-analysis.md)
- [Quily Chatbot Security Audit](reports/2026-02-05_chatbot-security-audit.md)
- [Free and Low-Cost Reranking Solutions for RAG](reports/2026-02-05_free-reranking-solutions-for-rag.md)
- [Migration Analysis: Vercel to Quilibrium QStorage](reports/2026-02-09_vercel-to-qstorage-migration-analysis.md)
- [QCL Feasibility Analysis: Can QCL Replace Server-Side Functionality for Quily?](reports/2026-02-11_qcl-feasibility-for-quily-migration.md)
- [Documentation Gap Analysis for RAG Quality](reports/2026-02-24_doc-gap-analysis.md)
- [Discord Bot Integration Research — Quily Chatbot](reports/2026-03-16_discord-bot-integration-research.md)
- [Model Scout — LLM Benchmark Results](reports/2026-03-21-model-scout-benchmark.md)
- [Model Benchmark — Full Eval Suite Results](reports/2026-03-22-model-benchmark.md)
- [Research: Humanizing LLM Output for Social Media Content](reports/2026-03-30-humanizing-llm-output-research.md)
- [Model Benchmark — DeepSeek V3.2 vs V4 Flash vs V4 Pro](reports/2026-06-03-model-benchmark-v3.2-vs-v4.md)
- [Model Scout — OpenRouter LLM Discovery](reports/2026-06-03-model-scout-openrouter.md)
- [Chat latency optimization — before/after report](reports/2026-07-10-chat-latency-optimization.md)
- [Reasoning A/B — reasoning ON vs OFF (2026-07-11)](reports/2026-07-11-reasoning-ab.md)
- [Quily as a Quorum bot — feasibility and chosen architecture](reports/2026-08-11-quily-in-quorum-feasibility.md)
- [Model Scout — OpenRouter LLM Discovery](reports/2026-09-08-model-scout-openrouter.md)

### Archived
- [LLM Provider Pricing Research](reports/archived/2026-01-30_llm-provider-pricing-research.md)
- [Starred Chats Management UI - Code Quality Analysis](reports/archived/2026-01-30_starred-chats-management-ui-analysis.md)
- [Chutes TEE (Trusted Execution Environment) Model Availability & Strategy](reports/archived/2026-02-09_chutes-tee-model-availability.md)
- [Documentation Gap Analysis for RAG Quality](reports/archived/2026-02-11_doc-gap-analysis.md)
- [Documentation Gap Analysis — February 13, 2026](reports/archived/2026-02-13_doc-gap-analysis.md)

### Competitors Research
- [Akash Network: Comprehensive Research Report](reports/competitors-research/2026-02-25_akash-network-research.md)
- [Arweave Deep Research Report](reports/competitors-research/2026-02-25_arweave-research.md)
- [IPFS & Filecoin: Deep Research Report for Quilibrium Comparison](reports/competitors-research/2026-02-25_ipfs-filecoin-research.md)
- [Secret Network: Deep Research Report](reports/competitors-research/2026-02-25_secret-network-research.md)

---

**Last Updated**: 2026-12-18 14:46:09