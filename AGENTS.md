# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Quily Chat is a self-hosted RAG chatbot that answers questions about the Quilibrium protocol. Users authenticate via OpenRouter API key or Chutes OAuth, and the system retrieves relevant documentation chunks from Supabase (pgvector) before streaming responses.

## Commands

```bash
# Development
yarn dev              # Start Next.js dev server

# Build & Type Check
yarn build            # Production build
yarn typecheck        # TypeScript type checking (tsc --noEmit)

# Data Ingestion
yarn ingest run -d ./docs           # Ingest markdown docs into Supabase
yarn ingest run -d ./docs --dry-run # Preview ingestion without uploading
yarn ingest count                    # Count chunks in database
```

## Architecture

### RAG Pipeline Flow

```
User Query → Embed (baai/bge-m3 via OpenRouter)
           → Vector Search (Supabase pgvector RPC: match_document_chunks_chutes)
           → Rerank (broad queries only: Cohere rerank-v3.5 if configured, else Cloudflare bge-reranker-base)
           → Build Context + System Prompt
           → Stream Response (OpenRouter LLM)
           → Return Sources as source-url parts
```

### Key Layers

- **API Route** (`app/api/chat/route.ts`): Streaming endpoint using AI SDK's `createUIMessageStream`. Validates requests, retrieves RAG context, streams LLM response with sources.

- **RAG Retriever** (`src/lib/rag/retriever.ts`): vector search (top 15, or 25 with product fan-out for broad queries). Narrow questions keep all 15 candidates, so reranking is skipped. Broad questions are reranked (Cohere if configured, else Cloudflare) down to 20.

- **RAG Prompt** (`src/lib/rag/prompt.ts`): Builds numbered context blocks and system prompt with citation instructions. Generates source URLs for docs.quilibrium.com.

- **Conversation Store** (`src/stores/conversationStore.ts`): Zustand store with localStorage persistence. Tracks conversations, messages, active state. Auto-generates titles from first user message.

- **Ingestion Pipeline** (`scripts/ingest/`): CLI tool using Commander.js. Loads markdown → chunks with RecursiveCharacterTextSplitter → embeds via OpenRouter → uploads to Supabase.

### State Management

- **API Key & Model**: `useLocalStorage` hook, persisted to localStorage
- **Conversations**: Zustand store with persist middleware, max 50 conversations
- **Hydration**: All localStorage state waits for hydration before rendering to prevent SSR mismatch

### Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL    # Supabase project URL
SUPABASE_SERVICE_ROLE_KEY   # Service role key (server-side only)
COHERE_API_KEY              # Optional reranking
OPENROUTER_API_KEY          # For ingestion; users can use OpenRouter or Chutes for chat
```

## Answer Accuracy

Improving answer accuracy is ongoing work. Before changing the answer model, retrieval, prompts or ingestion, read `.agents/docs/answer-accuracy.md`. It covers the known failure causes, the experiments that did not work, the before/after benchmarks to run, and the project rules: official docs are read-only, answer models must be open-weight, and price per answer matters.

## Code Conventions

- Path alias: `@/*` maps to project root
- Components organized by feature: `src/components/chat/`, `src/components/sidebar/`, `src/components/ui/`
- Types co-located with modules (`types.ts` alongside implementation)
- AI SDK v6 message format: uses `parts` array with `{ type: 'text', text: string }`

## Mobile-First Design Rules (Tailwind CSS)

**IMPORTANT:** Apply these rules automatically when writing ANY Tailwind CSS code. Do not wait for an audit.

### Typography: The Mobile Bump Scale

On mobile (< 640px), text needs to be one size larger than desktop for readability:

| For Desktop Size | Write This Pattern | Result |
|------------------|-------------------|--------|
| `text-xs` (12px) | `text-sm sm:text-xs` | 14px mobile, 12px desktop |
| `text-sm` (14px) | `text-base sm:text-sm` | 16px mobile, 14px desktop |

**Rules:**
- NEVER use bare `text-xs` for readable content (body text, labels, nav items, citations, help text)
- NEVER use bare `text-sm` for important readable content without considering mobile
- ALWAYS use the responsive pattern: `text-sm sm:text-xs` or `text-base sm:text-sm`
- ONLY exceptions: badges, decorative labels, character counters, keyboard hints

### Touch Targets: 44px Minimum

All interactive elements must have a minimum touch target of **44×44px** on mobile:

| Element | Minimum | Tailwind |
|---------|---------|----------|
| Buttons | 44×44px | `min-h-11 min-w-11` |
| Icon buttons | 44×44px | `p-2.5` around `w-6 h-6` icon, or `w-11 h-11` |
| List item links | 44px height | `py-3` minimum |
| Form inputs | 44px height | `h-11` |

**Rules:**
- NEVER use `w-6 h-6`, `w-8 h-8` alone on clickable icons without padding
- NEVER use `p-1`, `p-2` on icon buttons - use `p-2.5` or `p-3`
- NEVER use `py-1`, `py-2` on clickable list items - use `py-3`
- NEVER use `h-8`, `h-9` on inputs - use `h-11`
- ALWAYS ensure 8px+ gap between adjacent touch targets

### Quick Reference

```jsx
// WRONG - too small on mobile
<span className="text-xs">Label</span>
<button className="p-1"><Icon className="w-6 h-6" /></button>
<a className="py-1">Nav item</a>

// CORRECT - mobile-friendly
<span className="text-sm sm:text-xs">Label</span>
<button className="p-2.5"><Icon className="w-6 h-6" /></button>
<a className="py-3">Nav item</a>
```

## Surface Colors

- Use the semantic surface and interaction tokens in `app/globals.css`. Derive neutral surfaces from the shared blue-gray seed. Use purpose-specific colors for brand and feedback states.
- Check adjacent surfaces in both themes at mobile and desktop widths. Verify resting, hovered, focused, selected, and open states on their actual surrounding backgrounds. When surfaces need a visible edge, use a distinct tone, a border, or both.
- Use `floating-surface` for dropdowns, tooltips, and dialogs. Light theme uses a subtle border where the fill needs an edge. Dark theme generally uses a lighter raised surface and a shadow without a visible border. Preserve visible keyboard focus in both themes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

*Last updated: 2026-12-18*
