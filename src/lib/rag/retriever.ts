import { embed, rerank } from 'ai';
import { createCohere } from '@ai-sdk/cohere';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { supabase } from '../supabase';
import type { RetrievedChunk, RetrievalOptions } from './types';
import { rerankWithCloudflare } from './cloudflare-reranker';
import { selectStatusChunk, STATUS_SEARCH_COUNT } from './statusSource';

// Unified embedding model - BGE-M3 (1024 dims)
// Both OpenRouter and Chutes produce identical vectors for this model,
// allowing us to use a single table regardless of which provider generates the query embedding
const UNIFIED_EMBEDDING_MODEL = 'baai/bge-m3';
const CHUTES_EMBEDDING_MODEL_SLUG = 'chutes-baai-bge-m3';

// Rerank budget shared by both providers. Reranking is a fail-safe refinement, not a hard
// dependency: on timeout the code below falls back to similarity ordering (same as on error).
// Cohere's SDK exposes no timeout, so it's wrapped in a Promise.race; Cloudflare takes it as a param.
const RERANK_TIMEOUT_MS = 1200;

// Rerank budget for decomposed pools. 1200ms was calibrated in the 2026-07-10 latency work
// as roughly 2-4x an observed p50 of 300-600ms — but that p50 was measured on the
// single-query path, whose pool is ~15 chunks. Decomposed pools are several times larger and
// were never sized: measured p50 is ~1100ms at ~60 chunks, so the 1200ms budget sat right on
// the edge and the reranker aborted on essentially every broad query. This keeps the original
// "2-4x p50" principle and applies it to the pool the reranker is actually handed.
// Reranking stays a fail-safe refinement — every failure path below is unchanged.
const RERANK_TIMEOUT_MS_LARGE_POOL = 2500;

// Pool size above which the larger budget applies. The single-query path uses
// initialCount=15, so this only ever trips on the decomposition path.
const LARGE_POOL_THRESHOLD = 30;

// How many hits each sub-query contributes to the fused candidate pool.
//
// Decomposition fans a broad query out to the original query plus every entry in
// KNOWN_ENTITIES. Left unbounded, those 11 result lists produced a ~200-chunk pool that
// cannot be reranked inside RERANK_TIMEOUT_MS (measured 3902ms at 199 chunks vs 560ms at
// 15), so the reranker aborted on EVERY broad query and ordering silently fell through to
// raw `similarity`. Those similarities are not comparable across sub-queries — a chunk
// scoring 0.75 against "QStorage S3-compatible object storage" is not more relevant to the
// user than one scoring 0.56 against their actual question — so the correct document could
// be ranked below a hundred others. That is how "the AGPL license for Q and its services"
// returned zero chunks from Quilibrium-Licensing.md on 2026-08-11.
//
// Quota-ing per list rather than truncating the fused ranking is deliberate: it guarantees
// every sub-query, including the user's original question, contributes its own best hits
// regardless of how fusion would have scored them. RRF rewards a chunk for appearing across
// many lists, so a topic with no matching KNOWN_ENTITIES sub-query (licensing, governance,
// tokenomics) can never win on fused score alone no matter how well it answers the question.
// The quota is derived from a target POOL size rather than fixed per list, because the number
// of lists is KNOWN_ENTITIES.length + 1 and that list grows as Quilibrium ships products. A
// fixed per-list quota silently reinflates the pool with every entity added: going from 11 to
// 16 sub-queries at a fixed quota of 6 pushed rerank back over budget and reproduced the exact
// licensing failure this was written to fix. Sizing to the pool keeps rerank cost flat as the
// catalogue grows.
//
// Measured at 11 sub-queries: quota 4 -> 42-chunk pool (rerank ~1541ms), 6 -> 61 (~1069ms),
// 8 -> 80 (~1740ms). The reranker surfaced every licensing chunk at all three, so the target
// is set for latency headroom under RERANK_TIMEOUT_MS_LARGE_POOL, not for recall.
const TARGET_CANDIDATE_POOL = 60;

// Floor, so a large catalogue can never starve a sub-query down to a single hit.
const MIN_PER_LIST_QUOTA = 3;

// Below this concentration, the original query's own results are considered spread across the
// corpus (genuinely broad) rather than clustered on one document (focused).
//
// Measured over CONCENTRATION_SAMPLE results: every genuinely broad phrasing tested scores
// exactly 0.13, while focused questions that merely contain a broad keyword score 0.33-0.47.
// The threshold sits between those bands with roughly 1.3x headroom above and 1.9x below.
const COVERAGE_CONCENTRATION_THRESHOLD = 0.25;

// Concentration is measured over a FIXED number of results, never over the whole list. The
// list length is initialCount, which is itself 15 or 25 depending on isBroadQuery, so scoring
// the whole list makes the ratio depend on the very thing being classified: a document with 7
// chunks can reach 7/15 = 0.47 but only 7/25 = 0.28. Calibrating on one denominator and
// running on the other put the licensing query 0.03 away from the threshold, so it classified
// one way locally and the other way in production, and the production bot answered the AGPL
// question with one chunk per product and nothing from Quilibrium-Licensing.md.
const CONCENTRATION_SAMPLE = 15;

// Share of the final slots that may be spent guaranteeing one chunk per entity sub-query.
// The remainder is always filled by pure rerank relevance, so breadth can never consume the
// whole answer.
const COVERAGE_SLOT_SHARE = 0.7;

// Temporal keywords that indicate the user wants recent content
// Includes translations for major languages to support multilingual queries
const TEMPORAL_KEYWORDS = [
  // English
  'last', 'latest', 'recent', 'newest', 'most recent', 'previous',
  // Chinese (Simplified & Traditional)
  '最近', '最新', '上一次', '最後', '最后', '近期', '之前',
  // Spanish
  'último', 'última', 'reciente', 'más reciente', 'anterior',
  // French
  'dernier', 'dernière', 'récent', 'récente', 'plus récent', 'précédent',
  // German
  'letzte', 'letzten', 'neueste', 'aktuell', 'kürzlich', 'vorherige',
  // Portuguese
  'último', 'última', 'recente', 'mais recente', 'anterior',
  // Italian
  'ultimo', 'ultima', 'recente', 'più recente', 'precedente',
  // Russian
  'последний', 'последняя', 'недавний', 'новейший', 'предыдущий',
  // Japanese
  '最近', '最新', '前回', '直近',
  // Korean
  '최근', '최신', '마지막', '이전',
  // Arabic
  'الأخير', 'الأحدث', 'الأخيرة',
  // Hindi
  'पिछला', 'हाल', 'नवीनतम',
];

// Keywords that indicate the user wants current status/progress, not historical info.
// These queries benefit from the same temporal augmentation as explicit "latest/recent"
// queries — they need recent Discord updates, livestreams, and status docs.
const STATUS_KEYWORDS = [
  // English
  'status', 'progress', 'update', 'roadmap', 'timeline',
  'milestones', 'remaining', 'what\'s left', 'when will',
  'how far', 'current state', 'where are we', 'eta',
  'what\'s happening', 'what is happening',
  // Spanish
  'estado', 'progreso', 'actualización', 'hoja de ruta',
  // French
  'état', 'progrès', 'mise à jour', 'feuille de route',
  // German
  'fortschritt', 'aktualisierung', 'fahrplan',
];

/**
 * Check if query contains temporal keywords indicating recency intent,
 * OR status/progress keywords that imply the user wants current information.
 */
function isTemporalQuery(query: string): boolean {
  const lowerQuery = query.toLowerCase();
  return TEMPORAL_KEYWORDS.some(keyword => lowerQuery.includes(keyword))
    || STATUS_KEYWORDS.some(keyword => lowerQuery.includes(keyword));
}

// Keywords that indicate the user is asking specifically about livestreams/streams
const LIVESTREAM_KEYWORDS = [
  'livestream', 'live stream', 'stream', 'broadcast',
  'ama', 'town hall', 'townhall',
];

/**
 * Check if query is specifically about livestreams/streams
 */
function isLivestreamQuery(query: string): boolean {
  const lowerQuery = query.toLowerCase();
  return LIVESTREAM_KEYWORDS.some(keyword => lowerQuery.includes(keyword));
}

// Keywords that indicate the user is asking about multiple topics / wants a broad overview
const BROAD_QUERY_KEYWORDS = [
  'all', 'every', 'list', 'overview', 'summary', 'summarize',
  'products', 'services', 'features', 'tools', 'offerings',
  'what can', 'what does quilibrium offer', 'tell me about quilibrium',
  'everything', 'ecosystem', 'compare',
];

/**
 * Check if query is broad/multi-topic, warranting more retrieved chunks.
 * Uses word-boundary matching to avoid false positives from substring matches
 * (e.g., "chronologically" should not match "all").
 */
export function isBroadQuery(query: string): boolean {
  const lowerQuery = query.toLowerCase();
  return BROAD_QUERY_KEYWORDS.some(keyword => {
    // Multi-word keywords use simple includes (low false-positive risk)
    if (keyword.includes(' ')) return lowerQuery.includes(keyword);
    // Single-word keywords require word boundaries
    const regex = new RegExp(`\\b${keyword}\\b`);
    return regex.test(lowerQuery);
  });
}

// Known Quilibrium products/entities for query decomposition.
// When a broad or multi-entity query is detected, sub-queries are generated
// for matched entities so each product gets its own retrieval pass.
// Update this list when adding new product docs to the RAG knowledge base.
const KNOWN_ENTITIES = [
  // Well-documented (dedicated docs exist in RAG knowledge base)
  { name: 'QStorage', query: 'QStorage S3-compatible decentralized object storage',
    keywords: ['qstorage', 'storage', 'store', 'object storage', 's3', 'data storage'] },
  { name: 'QKMS', query: 'QKMS multi-party computation key management MPC',
    keywords: ['qkms', 'key management', 'keys', 'encrypt', 'encryption', 'kms', 'mpc'] },
  { name: 'QNS', query: 'QNS name service naming identity',
    keywords: ['qns', 'name service', 'naming', 'domain', '.q'] },
  { name: 'Quorum', query: 'Quorum peer-to-peer encrypted messenger',
    keywords: ['quorum', 'messenger', 'messaging', 'chat', 'wallet'] },
  { name: 'Hypersnap', query: 'Hypersnap Snapchain Farcaster Rust implementation',
    keywords: ['hypersnap', 'snapchain', 'farcaster', 'snap'] },

  // Well-documented (dedicated docs exist in RAG knowledge base)
  { name: 'Klearu', query: 'Klearu private AI inference LLM two-party computation 2PC E2EE ML',
    keywords: ['klearu', 'private ai', 'private inference', 'private llm', 'llm', 'ai inference', 'machine learning', 'ml inference', '2pc', 'two-party', 'e2ee ml', 'slide', 'local ai', 'run ai', 'ai model', 'language model'] },

  // Products documented after this list was first written. Without an entry here a product
  // gets no retrieval pass of its own, so a broad "what does Quilibrium offer" question can
  // never surface it however good its docs are.
  //
  // Scope note: this list is Quilibrium's OWN products only. Community ecosystem projects
  // (Quilscan, ZapMe, and similar) have docs in the knowledge base but are not Quilibrium Inc
  // services, so they must not be fanned out to as if they were part of the product catalogue.
  { name: 'MetaVM', query: 'MetaVM zero-knowledge proof system for VM execution RISC-V EVM',
    keywords: ['metavm', 'meta vm', 'zkvm', 'zero-knowledge proof', 'risc-v', 'virtual machine'] },
  { name: 'QCL', query: 'QCL Q Compute Language garbled circuits MPC application language',
    keywords: ['qcl', 'q compute language', 'compute language', 'garbled circuit'] },
  // "balance" alone is far too common (token balances, account balances), so this entity is
  // matched only by multi-word phrases that unambiguously mean the language.
  { name: 'Balance', query: 'Balance programming language for distributed systems capabilities CSP',
    keywords: ['balance language', 'balance programming', 'programming language'] },
  { name: 'MegaRPC', query: 'MegaRPC privacy-preserving RPC service oblivious RAM',
    keywords: ['megarpc', 'mega rpc', 'rpc'] },
  { name: 'QConsole', query: 'QConsole account credits deposits billing dashboard for Q services',
    keywords: ['qconsole', 'q console', 'console', 'credits', 'billing', 'deposit'] },

  // Lightly documented (mentioned in talks/overviews, no dedicated docs yet)
  { name: 'Quark', query: 'Quark 3D game asset library SDK',
    keywords: ['quark', 'game', 'gaming', '3d', 'asset', 'game engine'] },
  { name: 'QPing', query: 'QPing dispatch notification mechanism',
    keywords: ['qping', 'ping', 'dispatch', 'notification'] },
  { name: 'Bridge', query: 'Bridge Ethereum cross-chain QUIL wQUIL',
    keywords: ['bridge', 'cross-chain', 'wquil', 'bridging'] },
  { name: 'QQ', query: 'QQ SQS-compatible message queue service',
    keywords: ['qq', 'message queue', 'sqs', 'queue'] },
] as const;

type KnownEntity = (typeof KNOWN_ENTITIES)[number];

/**
 * Find entities mentioned in the query by scanning keyword mappings.
 * Returns matched entities (empty array if none matched).
 */
function findMatchedEntities(query: string): KnownEntity[] {
  const lowerQuery = query.toLowerCase();
  return KNOWN_ENTITIES.filter(entity =>
    entity.keywords.some(kw => lowerQuery.includes(kw))
  );
}

/**
 * Reciprocal Rank Fusion — merges multiple ranked result lists into a single score.
 * Formula: score(doc) = Σ 1/(k + rank) where k=60 (standard constant from RAG-Fusion paper).
 * Ranks are 0-indexed positions within each result list.
 */
function reciprocalRankFusion(
  rankedLists: { id: number }[][],
  k: number = 60
): Map<number, number> {
  const scores = new Map<number, number>();
  for (const list of rankedLists) {
    for (let rank = 0; rank < list.length; rank++) {
      const { id } = list[rank];
      scores.set(id, (scores.get(id) || 0) + 1 / (k + rank));
    }
  }
  return scores;
}

/**
 * Fetch the most recent document chunks by publication date
 * Used to augment vector search for temporal queries
 * Returns chunks from unique source files (most recent documents)
 *
 * @param limit - Max unique documents to return
 * @param docType - Optional doc_type filter (e.g. 'livestream_transcript')
 * @param sourceFile - If set, look up the lead chunk for this file
 */
async function fetchRecentChunks(limit: number = 3, docType?: string, sourceFile?: string): Promise<{
  id: number;
  content: string;
  source_file: string;
  heading_path: string | null;
  source_url: string | null;
  published_date: string | null;
  title: string | null;
  doc_type: string | null;
  similarity: number;
}[]> {
  let query = supabase
    .from('document_chunks_chutes')
    .select('id, content, source_file, heading_path, source_url, published_date, title, doc_type')
    .not('published_date', 'is', null);

  if (sourceFile) {
    query = query.eq('source_file', sourceFile).eq('chunk_index', 0);
  } else if (docType) {
    query = query.eq('doc_type', docType);
  } else {
    // A routine manifest check is an observation, even when nothing shipped.
    // Keep it out of the generic "latest news" slot.
    query = query.or('doc_type.is.null,doc_type.neq.official_node_release');
  }

  const { data, error } = await query
    .order('published_date', { ascending: false })
    .order('id', { ascending: true }) // Tiebreaker: first chunk of a doc wins (contains header + newest content)
    .limit(limit * 5); // Fetch more to get unique source files

  if (error || !data) {
    console.warn('Failed to fetch recent chunks:', error?.message);
    return [];
  }

  // Deduplicate by source_file, keeping the first chunk from each unique document
  const seen = new Set<string>();
  const unique = data.filter(chunk => {
    if (seen.has(chunk.source_file)) return false;
    seen.add(chunk.source_file);
    return true;
  }).slice(0, limit);

  // Add a synthetic similarity score (high since we're explicitly fetching for recency)
  return unique.map(chunk => ({
    ...chunk,
    similarity: 0.6, // Synthetic score to indicate relevance
  }));
}

/**
 * Fetch document chunks by their database IDs
 * Used for conversational context - re-retrieving previously cited docs
 */
async function fetchPriorityChunks(ids: number[]): Promise<{
  id: number;
  content: string;
  source_file: string;
  heading_path: string | null;
  source_url: string | null;
  published_date: string | null;
  title: string | null;
  doc_type: string | null;
  similarity: number;
}[]> {
  if (ids.length === 0) return [];

  const { data, error } = await supabase
    .from('document_chunks_chutes')
    .select('id, content, source_file, heading_path, source_url, published_date, title, doc_type')
    .in('id', ids);

  if (error || !data) {
    console.warn('Failed to fetch priority chunks:', error?.message);
    return [];
  }

  return data.map((chunk) => ({
    ...chunk,
    similarity: 0.45, // Synthetic score - low enough that relevant new results can beat it
  }));
}

// Chutes API response type
interface ChutesEmbeddingResponse {
  data: Array<{
    embedding: number[];
    index: number;
  }>;
  model: string;
}

/**
 * Call Chutes embedding API directly
 * The AI SDK provider has a bug where it routes to api.chutes.ai instead of the chute URL
 */
async function getChutesEmbedding(text: string, apiKey: string): Promise<number[]> {
  const url = `https://${CHUTES_EMBEDDING_MODEL_SLUG}.chutes.ai/v1/embeddings`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      input: [text],
      model: 'BAAI/bge-m3',
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error');
    throw new Error(`Chutes API error ${response.status}: ${errorText}`);
  }

  const data = (await response.json()) as ChutesEmbeddingResponse;
  return data.data[0].embedding;
}

/**
 * Generate an embedding for the given text using the configured provider.
 * Extracted as a helper so it can be called for both the original query and sub-queries.
 */
async function generateEmbedding(
  text: string,
  provider: 'openrouter' | 'chutes',
  apiKey?: string,
  accessToken?: string,
  model?: string
): Promise<number[]> {
  if (provider === 'chutes') {
    if (!accessToken) throw new Error('Chutes access token is required for embeddings');
    return getChutesEmbedding(text, accessToken);
  }
  if (!apiKey) throw new Error('OpenRouter API key is required for embeddings');
  // Dynamic latency routing on the query embedding. bge-m3 is deterministic, so the vectors
  // stay index-compatible regardless of which provider serves them (verified via retrieval-
  // parity, task 2026-07-10). We previously PINNED a fixed order ['SiliconFlow','DeepInfra'],
  // but a fixed order photographs one moment and rots: SiliconFlow later stopped serving
  // bge-m3 on OpenRouter entirely (only DeepInfra + Parasail remain as of 2026-07-11), so the
  // pin degenerated to DeepInfra-only. `sort:'latency'` self-corrects — it picks the fastest
  // live provider each request instead of a stale name. The MODEL is fixed (index parity);
  // only the PROVIDER floats. Toggle: OPENROUTER_EMBED_SORT="" disables routing; a fixed order
  // can still be forced via OPENROUTER_EMBED_ORDER (takes precedence when set).
  const embedOrder = (process.env.OPENROUTER_EMBED_ORDER ?? '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  const embedSort = process.env.OPENROUTER_EMBED_SORT ?? 'latency';
  const embedRouting: { order?: string[]; sort?: 'latency' } | undefined =
    embedOrder.length > 0
      ? { order: embedOrder }
      : embedSort
        ? { sort: embedSort as 'latency' }
        : undefined;
  const openrouter = createOpenRouter({ apiKey });
  const result = await embed({
    model: openrouter.textEmbeddingModel(
      model || process.env.OPENROUTER_EMBEDDING_MODEL || UNIFIED_EMBEDDING_MODEL,
      embedRouting ? { provider: embedRouting } : undefined
    ),
    value: text,
    // Only two providers serve bge-m3, so ride out short overload spikes.
    maxRetries: 4,
  });
  return result.embedding;
}

/**
 * Two-stage retrieval with optional Cohere reranking, with query decomposition
 * for broad/multi-entity queries.
 *
 * Stage 0 (conditional): Decompose broad/multi-entity queries into sub-queries
 * Stage 1: Vector search via Supabase RPC (parallel for decomposed queries)
 * Stage 2: Rerank with Cohere if API key available
 *
 * Graceful degradation: If reranking fails, falls back to similarity-based selection
 *
 * @param query - User's search query
 * @param options - Retrieval configuration
 * @returns Array of retrieved chunks with citation indices
 */
export async function retrieveWithReranking(
  query: string,
  options: RetrievalOptions
): Promise<RetrievedChunk[]> {
  const {
    embeddingProvider = 'openrouter',
    embeddingApiKey,
    chutesAccessToken,
    embeddingModel,
    cohereApiKey,
    initialCount: requestedInitialCount,
    finalCount: requestedFinalCount,
    similarityThreshold = 0.35, // Lower threshold - text-embedding-3-small typically produces 0.3-0.6 similarity scores
    priorityDocIds = [],
    catalogIntent,
    supplementalQuery,
    preferMaintainedStatus = false,
  } = options;

  // Dynamic retrieval: broad/multi-topic queries get more chunks for better coverage.
  // The Cloudflare reranker often demoted the passage that answers a narrow
  // question to the bottom of its 15 candidates (2026-11-26 accuracy study).
  // Narrow questions therefore keep every candidate, which skips the rerank
  // cutoff, and broad ones keep 20 of the fused pool instead of 10. In a blind
  // graded live comparison this raised essential claims met from 31/39 to
  // 36/39 with the same model, and narrow retrieval got about 1 s faster.
  const broad = catalogIntent ?? isBroadQuery(query);
  const initialCount = requestedInitialCount ?? (broad ? 25 : 15);
  const finalCount = requestedFinalCount ?? (broad ? 20 : 15);
  const statusSearchCount = preferMaintainedStatus && requestedInitialCount === undefined
    ? Math.max(initialCount, STATUS_SEARCH_COUNT)
    : initialCount;

  // Fetch priority docs in parallel with vector search for better latency
  const priorityChunksPromise =
    priorityDocIds.length > 0 ? fetchPriorityChunks(priorityDocIds) : Promise.resolve([]);

  // Use unified BGE-M3 table (1024-dim) for all providers
  const rpcFunction = 'match_document_chunks_chutes';

  // --- Query Decomposition (Stage 0) ---
  // Trigger A: broad query → sub-queries for ALL entities
  // Trigger B: 2+ entities matched by keywords → sub-queries for matched entities only
  const matchedEntities = findMatchedEntities(query);
  const shouldDecompose = broad || matchedEntities.length >= 2 || Boolean(supplementalQuery);
  const decomposedEntities = broad ? [...KNOWN_ENTITIES] : matchedEntities;

  let candidates: {
    id: number;
    content: string;
    source_file: string;
    heading_path: string | null;
    source_url: string | null;
    published_date: string | null;
    title: string | null;
    doc_type: string | null;
    similarity: number;
  }[];
  let statusChunk: (typeof candidates)[number] | undefined;

  // Chunk ids contributed by each entity sub-query, in that sub-query's own rank order.
  // Only populated on the decomposition path, and only used to guarantee coverage.
  let entitySubQueryIds: number[][] = [];
  // Chunk ids from the ORIGINAL query's own sub-query, in its own rank order. Scores within a
  // single list share one embedding and so are comparable; scores across lists are not.
  let originalSubQueryIds: number[] = [];

  // Similarity against the user's own query, per chunk id. Populated only from a search using
  // the user's query embedding, so a chunk retrieved solely by an entity sub-query is absent,
  // as is anything carrying a synthetic score. Absence means "relevance to the question is
  // unknown", which is the distinction the quality signal needs and `similarity` cannot make.
  const directSimilarityById = new Map<number, number>();
  // Whether to spend final slots guaranteeing per-entity coverage (see below).
  let enforceEntityCoverage = false;

  if (shouldDecompose) {
    // Build sub-query list: original query + one per matched entity
    const allQueries = [query, ...decomposedEntities.map(e => e.query)];
    if (supplementalQuery && !allQueries.includes(supplementalQuery)) allQueries.push(supplementalQuery);

    console.log('[RAG] Query decomposition triggered:', {
      trigger: broad ? 'broad' : matchedEntities.length >= 2 ? 'multi-entity' : 'supplemental',
      matchedEntities: decomposedEntities.map(e => e.name),
      totalSubQueries: allQueries.length,
    });

    // Generate embeddings for all queries in parallel — tolerate partial failures
    const embeddingResults = await Promise.allSettled(
      allQueries.map(q => generateEmbedding(q, embeddingProvider, embeddingApiKey, chutesAccessToken, embeddingModel))
    );

    const successfulEmbeddings = embeddingResults
      .map((r, i) => r.status === 'fulfilled' ? { query: allQueries[i], embedding: r.value } : null)
      .filter((r): r is { query: string; embedding: number[] } => r !== null);

    const failedCount = allQueries.length - successfulEmbeddings.length;
    if (failedCount > 0) {
      console.warn(`[RAG] ${failedCount}/${allQueries.length} sub-query embeddings failed`);
    }

    if (successfulEmbeddings.length === 0) {
      // All embeddings failed — this shouldn't happen, but throw so the caller knows
      throw new Error('All sub-query embeddings failed during query decomposition');
    }

    // Run vector searches in parallel for each successful embedding
    const searchResults = await Promise.allSettled(
      successfulEmbeddings.map(({ embedding, query: embeddingQuery }) =>
        supabase.rpc(rpcFunction, {
          query_embedding: embedding,
          match_threshold: similarityThreshold,
          match_count: embeddingQuery === query ? statusSearchCount : initialCount,
        })
      )
    );

    // Collect successful search result lists for RRF
    const rankedLists: { id: number; content: string; source_file: string; heading_path: string | null; source_url: string | null; published_date: string | null; title: string | null; doc_type: string | null; similarity: number }[][] = [];
    for (let i = 0; i < searchResults.length; i++) {
      const result = searchResults[i];
      if (result.status === 'fulfilled' && !result.value.error && result.value.data) {
        if (preferMaintainedStatus && successfulEmbeddings[i].query === query) statusChunk = selectStatusChunk(result.value.data);
        rankedLists.push(result.value.data.slice(0, initialCount));
      } else {
        const errMsg = result.status === 'rejected' ? result.reason : result.value.error?.message;
        console.warn(`[RAG] Sub-query vector search failed for "${successfulEmbeddings[i].query}":`, errMsg);
      }
    }

    console.log('[RAG] Query decomposition results:', {
      successfulEmbeddings: successfulEmbeddings.length,
      successfulSearches: rankedLists.length,
    });

    if (rankedLists.length === 0) {
      // All searches failed — throw so caller knows
      throw new Error('All sub-query vector searches failed during query decomposition');
    }

    // Bound the pool before fusing (see TARGET_CANDIDATE_POOL above)
    const perListQuota = Math.max(
      MIN_PER_LIST_QUOTA,
      Math.ceil(TARGET_CANDIDATE_POOL / rankedLists.length)
    );
    const quotaLists = rankedLists.map((list) => list.slice(0, perListQuota));

    // Decide whether this query needs per-entity coverage in the final result.
    //
    // Reranking and coverage pull in opposite directions. The reranker scores every chunk
    // against the ONE original query, so on a decomposed query it collapses the fan-out back
    // into "chunks most similar to the question" — exactly the single-embedding behaviour
    // decomposition exists to escape. Measured: once reranking started succeeding, coverage of
    // "tell me about all Quilibrium products" fell from 4 distinct product docs to 2.
    //
    // The discriminator is how concentrated the ORIGINAL query's own results are. A question
    // that merely contains a broad keyword still lands mostly on one document ("...AGPL license
    // for Q and its services" -> 0.40 on Quilibrium-Licensing.md, "give me an overview of QKMS"
    // -> 0.47), whereas a genuinely broad question spreads thin across the corpus (all of
    // "all Quilibrium products", "what services does Quilibrium offer", "the Quilibrium
    // ecosystem", "list everything Quilibrium can do" measured 0.13). Only the spread-out case
    // should spend slots on breadth; for the concentrated case the reranker is already right.
    const originalList =
      successfulEmbeddings[0]?.query === query && rankedLists.length > 0 ? rankedLists[0] : null;
    if (originalList && originalList.length > 0 && (broad || matchedEntities.length >= 2)) {
      const sample = originalList.slice(0, CONCENTRATION_SAMPLE);
      const perFile = new Map<string, number>();
      for (const c of sample) perFile.set(c.source_file, (perFile.get(c.source_file) ?? 0) + 1);
      const concentration = Math.max(...perFile.values()) / sample.length;
      enforceEntityCoverage = concentration < COVERAGE_CONCENTRATION_THRESHOLD;
      console.log('[RAG] Original-query concentration:', {
        concentration: concentration.toFixed(2),
        enforceEntityCoverage,
      });
    }

    // Index 0 is the original query; the rest are the entity sub-queries whose
    // representation coverage enforcement protects.
    entitySubQueryIds = (originalList ? quotaLists.slice(1) : quotaLists).map((list) =>
      list.map((c) => c.id)
    );
    originalSubQueryIds = originalList ? quotaLists[0].map((c) => c.id) : [];

    // Record scores from the user's own query only. Uses the full pre-quota list so a chunk
    // the user's query genuinely matched still counts even if the quota kept it out of the pool.
    for (const chunk of originalList ?? []) directSimilarityById.set(chunk.id, chunk.similarity);

    // Merge via Reciprocal Rank Fusion
    const rrfScores = reciprocalRankFusion(quotaLists);

    // Build a deduplicated chunk map (keep highest similarity from any list)
    const chunkMap = new Map<number, typeof candidates[number]>();
    for (const list of quotaLists) {
      for (const chunk of list) {
        const existing = chunkMap.get(chunk.id);
        if (!existing || chunk.similarity > existing.similarity) {
          chunkMap.set(chunk.id, chunk);
        }
      }
    }

    // Sort by RRF score (descending), use similarity as tiebreaker
    candidates = Array.from(chunkMap.values()).sort((a, b) => {
      const scoreA = rrfScores.get(a.id) || 0;
      const scoreB = rrfScores.get(b.id) || 0;
      return scoreB - scoreA || b.similarity - a.similarity;
    });
  } else {
    // Standard single-query retrieval (no decomposition)
    const embedding = await generateEmbedding(query, embeddingProvider, embeddingApiKey, chutesAccessToken, embeddingModel);

    const { data: vectorCandidates, error } = await supabase.rpc(rpcFunction, {
      query_embedding: embedding,
      match_threshold: similarityThreshold,
      match_count: statusSearchCount,
    });

    if (error) {
      throw new Error(`Supabase RPC error: ${error.message}`);
    }

    if (preferMaintainedStatus) statusChunk = selectStatusChunk(vectorCandidates || []);
    candidates = (vectorCandidates || []).slice(0, initialCount);
    // Every candidate here was scored against the user's own embedding.
    for (const chunk of candidates) directSimilarityById.set(chunk.id, chunk.similarity);
  }

  // Merge priority docs (previously cited) - await parallel fetch
  const priorityChunks = await priorityChunksPromise;
  if (priorityChunks.length > 0) {
    // Remove priority docs from vector results to avoid duplicates
    const priorityIds = new Set(priorityChunks.map((c) => c.id));
    candidates = candidates.filter((c: { id: number }) => !priorityIds.has(c.id));

    // Prepend priority docs so they're always included
    candidates = [...priorityChunks, ...candidates];
  }

  const isTemporal = isTemporalQuery(query);

  // For temporal queries, augment with recent content by date
  // This ensures "last/recent/latest" queries include actually recent documents
  // regardless of how the user phrases their request (works for any language)
  //
  // IMPORTANT: Recent chunks are held separately as "reserved" slots so the
  // reranker cannot evict them. After reranking the remaining candidates,
  // reserved chunks are prepended to guarantee they reach the LLM context.
  let reservedTemporalChunks: typeof candidates = [];
  let genericRecentFile: string | undefined;

  if (isTemporal) {
    // If the user is asking about livestreams specifically, only fetch recent livestreams.
    // For generic temporal queries ("what's the latest?"), fetch a mix: 1 most recent doc
    // of any type + 1 most recent livestream + 1 most recent Discord announcement.
    // This ensures temporal queries surface news from all primary content sources.
    let recentChunks: Awaited<ReturnType<typeof fetchRecentChunks>>;

    if (isLivestreamQuery(query)) {
      recentChunks = await fetchRecentChunks(3, 'livestream_transcript');
    } else {
      const [genericRecent, livestreamRecent, discordRecent] = await Promise.all([
        fetchRecentChunks(1),
        fetchRecentChunks(1, 'livestream_transcript'),
        fetchRecentChunks(1, 'discord_announcement'),
      ]);
      genericRecentFile = genericRecent[0]?.source_file;
      // Merge, deduplicating by source_file
      const seenFiles = new Set(genericRecent.map(c => c.source_file));
      const extra = [...livestreamRecent, ...discordRecent].filter(c => !seenFiles.has(c.source_file));
      recentChunks = [...genericRecent, ...extra];
    }

    // Remove any recent chunks that already exist in candidates (avoid duplicates)
    const existingIds = new Set(candidates.map((c: { id: number }) => c.id));
    const newChunks = recentChunks.filter(c => !existingIds.has(c.id));

    // Also pull out candidates that match reserved source files so they don't
    // compete in reranking and then appear twice
    const reservedFiles = new Set(recentChunks.map(c => c.source_file));
    const pulledFromCandidates = candidates.filter(c => reservedFiles.has(c.source_file));
    candidates = candidates.filter(c => !reservedFiles.has(c.source_file));

    // Use the richer version: prefer the candidate chunk (has real similarity score)
    // over the fetchRecentChunks version, but fall back to the recent chunk
    const reservedMap = new Map<string, typeof candidates[number]>();
    for (const chunk of [...newChunks, ...recentChunks]) {
      if (!reservedMap.has(chunk.source_file)) reservedMap.set(chunk.source_file, chunk);
    }
    for (const chunk of pulledFromCandidates) {
      // Prefer candidate version (has real similarity) over synthetic
      reservedMap.set(chunk.source_file, chunk);
    }
    reservedTemporalChunks = Array.from(reservedMap.values())
      .sort((a, b) => (b.published_date || '').localeCompare(a.published_date || ''))
      .slice(0, 3);
  }

  if (statusChunk) {
    // Match the source semantically. For maintained guides, use its lead
    // status passage even when a command or design passage matched better.
    // Generated snapshots keep their dated observation in a single chunk.
    const [statusEvidence] = statusChunk.source_file.startsWith('custom/auto/')
      ? [statusChunk]
      : await fetchRecentChunks(1, undefined, statusChunk.source_file);
    if (statusEvidence) {
      const fitsWithoutReranking = candidates.length <= Math.max(1, finalCount - reservedTemporalChunks.length);
      candidates = candidates.filter(chunk => chunk.id !== statusEvidence.id);
      const recent = reservedTemporalChunks.filter(chunk => chunk.source_file !== statusEvidence.source_file);
      // Reuse the generic recency slot first. Keep any explicitly reserved
      // livestream or announcement evidence alongside the maintained source.
      reservedTemporalChunks = [statusEvidence, ...(recent.length === 3
        ? recent.filter(chunk => chunk.source_file !== genericRecentFile)
        : recent)].slice(0, 3);
      if (fitsWithoutReranking) {
        candidates = candidates.slice(0, Math.max(1, finalCount - reservedTemporalChunks.length));
      }
      directSimilarityById.set(statusChunk.id, statusChunk.similarity);
    }
  }

  if (candidates.length === 0 && reservedTemporalChunks.length === 0) {
    return [];
  }

  // For temporal queries, reduce finalCount for the reranking pool since
  // reserved temporal chunks will fill the remaining slots
  const reservedCount = reservedTemporalChunks.length;
  const rerankFinalCount = Math.max(1, finalCount - reservedCount);

  // Helper: merge reserved temporal chunks with reranked results, assigning
  // sequential citation indices. Reserved chunks come first so the LLM sees
  // the most-recent documents at the top of its context.
  const mergeWithReserved = (rerankedChunks: RetrievedChunk[]): RetrievedChunk[] => {
    const reservedAsChunks: RetrievedChunk[] = reservedTemporalChunks.map((chunk, idx) => ({
      id: chunk.id,
      content: chunk.content,
      source_file: chunk.source_file,
      heading_path: chunk.heading_path,
      source_url: chunk.source_url,
      published_date: chunk.published_date,
      title: chunk.title,
      doc_type: chunk.doc_type,
      similarity: chunk.similarity,
      directSimilarity: directSimilarityById.get(chunk.id) ?? null,
      citationIndex: idx + 1,
    }));

    // Re-number reranked chunks to follow reserved ones
    const shifted = rerankedChunks.map((chunk, idx) => ({
      ...chunk,
      citationIndex: reservedCount + idx + 1,
    }));

    return [...reservedAsChunks, ...shifted];
  };

  // Helper to map reranked results to chunks.
  // For temporal/status queries, applies a post-rerank recency boost so recent
  // documents can outrank older ones that the reranker scored slightly higher.
  // The reranker (Cohere/Cloudflare) scores purely on content relevance and has
  // no awareness of publication dates, so without this boost, old but keyword-rich
  // transcripts dominate even when recent sources are more current.
  const mapRankedToChunks = (
    ranking: { originalIndex: number; score: number }[]
  ): RetrievedChunk[] => {
    const RECENCY_BOOST_MAX = 0.15;
    const RECENCY_WINDOW_DAYS = 90;
    const now = Date.now();

    const boosted = ranking.map(ranked => {
      const original = candidates[ranked.originalIndex];
      let adjustedScore = ranked.score;

      if (isTemporal && original.published_date) {
        const ageDays = (now - new Date(original.published_date).getTime()) / (1000 * 60 * 60 * 24);
        if (ageDays >= 0 && ageDays <= RECENCY_WINDOW_DAYS) {
          adjustedScore += RECENCY_BOOST_MAX * (1 - ageDays / RECENCY_WINDOW_DAYS);
        }
      }

      return { original, adjustedScore };
    });

    // Re-sort by adjusted score and take the top results
    boosted.sort((a, b) => b.adjustedScore - a.adjustedScore);

    // For genuinely broad queries, guarantee each entity sub-query is represented before
    // filling the rest by pure relevance. Without this the reranker answers "which chunks
    // best match the question" when the user asked "what are all the things" — a different
    // question. Selection walks the reranked order, so each entity contributes its own
    // best-scoring chunk rather than an arbitrary one.
    const selected = boosted.slice();
    if (enforceEntityCoverage && entitySubQueryIds.length > 0) {
      const coverageBudget = Math.min(
        Math.floor(rerankFinalCount * COVERAGE_SLOT_SHARE),
        entitySubQueryIds.length
      );
      const picked: typeof boosted = [];
      const pickedIds = new Set<number>();
      const coveredLists = new Set<number>();

      for (const item of boosted) {
        if (picked.length >= coverageBudget) break;
        const listIdx = entitySubQueryIds.findIndex(
          (ids, i) => !coveredLists.has(i) && ids.includes(item.original.id)
        );
        if (listIdx >= 0) {
          picked.push(item);
          pickedIds.add(item.original.id);
          coveredLists.add(listIdx);
        }
      }
      // Remaining slots go to the highest-ranked chunks not already picked.
      for (const item of boosted) {
        if (picked.length >= rerankFinalCount) break;
        if (!pickedIds.has(item.original.id)) {
          picked.push(item);
          pickedIds.add(item.original.id);
        }
      }
      // Present in relevance order regardless of why each chunk was selected.
      picked.sort((a, b) => b.adjustedScore - a.adjustedScore);
      selected.splice(0, selected.length, ...picked);
    }

    return selected.slice(0, rerankFinalCount).map((item, idx) => ({
      id: item.original.id,
      content: item.original.content,
      source_file: item.original.source_file,
      heading_path: item.original.heading_path,
      source_url: item.original.source_url,
      published_date: item.original.published_date,
      title: item.original.title,
      doc_type: item.original.doc_type,
      similarity: item.original.similarity,
      directSimilarity: directSimilarityById.get(item.original.id) ?? null,
      citationIndex: idx + 1,
    }));
  };

  // Ordering used whenever reranking is unavailable — no key configured, provider down, or
  // timeout. This is not a rare path: the web deployment ran without any reranker configured
  // for its entire life, so the fallback WAS the ranking there.
  //
  // On the single-query path every candidate was scored against the same embedding, so sorting
  // by similarity is meaningful. On the decomposition path it is not: each candidate's
  // `similarity` is against whichever sub-query retrieved it, and the merge step keeps the
  // MAX across sub-queries. A chunk scoring 0.75 against the synthetic sub-query "QStorage
  // S3-compatible object storage" then outranks one scoring 0.56 against the user's actual
  // question, even for a question about licensing. That comparison is what buried
  // Quilibrium-Licensing.md at rank 109 of 199 on 2026-08-11.
  //
  // So on the decomposition path, order by RANK WITHIN A LIST — which is comparable — instead
  // of by raw score across lists. Which list leads depends on the same signal the rerank path
  // uses: a focused question leads with its own results, a genuinely broad one interleaves
  // sub-queries so no single product dominates.
  const fallbackOrdering = (): typeof candidates => {
    const decomposed = originalSubQueryIds.length > 0 || entitySubQueryIds.length > 0;
    if (!decomposed) {
      return [...candidates].sort((a, b) => b.similarity - a.similarity);
    }

    const byId = new Map(candidates.map((c) => [c.id, c]));
    const ordered: typeof candidates = [];
    const taken = new Set<number>();
    const take = (id: number) => {
      const chunk = byId.get(id);
      if (chunk && !taken.has(id)) {
        taken.add(id);
        ordered.push(chunk);
      }
    };
    const interleave = (lists: number[][]) => {
      const longest = lists.reduce((m, l) => Math.max(m, l.length), 0);
      for (let i = 0; i < longest; i++) for (const list of lists) if (list[i] !== undefined) take(list[i]);
    };

    if (enforceEntityCoverage) {
      interleave([originalSubQueryIds, ...entitySubQueryIds]);
    } else {
      for (const id of originalSubQueryIds) take(id);
      interleave(entitySubQueryIds);
    }

    // Priority (previously cited) and temporal chunks belong to no sub-query list; they keep
    // competing on their own scores rather than being dropped.
    const leftovers = candidates
      .filter((c) => !taken.has(c.id))
      .sort((a, b) => b.similarity - a.similarity);
    return [...ordered, ...leftovers];
  };

  const fallbackToSimilarity = (): RetrievedChunk[] => {
    return fallbackOrdering()
      .slice(0, rerankFinalCount)
      .map(
        (
          chunk: {
            id: number;
            content: string;
            source_file: string;
            heading_path: string | null;
            source_url: string | null;
            published_date: string | null;
            title: string | null;
            doc_type: string | null;
            similarity: number;
          },
          idx: number
        ): RetrievedChunk => ({
          ...chunk,
          directSimilarity: directSimilarityById.get(chunk.id) ?? null,
          citationIndex: idx + 1,
        })
      );
  };

  // If no candidates left after reserving temporal chunks, just return reserved
  if (candidates.length === 0) {
    return mergeWithReserved([]);
  }

  // Stage 2: Reranking (with graceful fallback)
  // Only attempt reranking if we have more candidates than needed
  if (candidates.length <= rerankFinalCount) {
    return mergeWithReserved(fallbackToSimilarity());
  }

  // For temporal/status queries, ask the reranker for more results than needed
  // so the post-rerank recency boost has a wider pool to promote recent docs.
  // mapRankedToChunks will apply the boost and trim back to rerankFinalCount.
  const rerankTopN = isTemporal
    ? Math.min(candidates.length, rerankFinalCount * 2)
    : rerankFinalCount;

  // Size the rerank budget to the pool the reranker is actually handed, not to a
  // constant tuned for the single-query path. Applies to both providers so a large
  // pool doesn't burn the whole budget failing Cohere before Cloudflare is tried.
  const rerankBudgetMs =
    candidates.length > LARGE_POOL_THRESHOLD ? RERANK_TIMEOUT_MS_LARGE_POOL : RERANK_TIMEOUT_MS;

  // Resolve Cohere API key: options > environment
  const resolvedCohereKey = cohereApiKey || process.env.COHERE_API_KEY;

  // Try Cohere reranking (paid, highest quality)
  if (resolvedCohereKey) {
    try {
      const cohereProvider = createCohere({ apiKey: resolvedCohereKey });
      const { ranking } = await Promise.race([
        rerank({
          model: cohereProvider.reranking('rerank-v3.5'),
          query,
          documents: candidates.map((c: { content: string }) => c.content),
          topN: rerankTopN,
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Cohere rerank timeout')), rerankBudgetMs)
        ),
      ]);
      return mergeWithReserved(mapRankedToChunks(ranking));
    } catch (cohereError) {
      console.warn('Cohere reranking failed, trying Cloudflare:', cohereError);
      // Fall through to Cloudflare
    }
  }

  // Try Cloudflare reranking (free tier)
  const cloudflareAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const cloudflareApiToken = process.env.CLOUDFLARE_API_TOKEN;

  if (cloudflareAccountId && cloudflareApiToken) {
    try {
      const ranking = await rerankWithCloudflare(
        query,
        candidates.map((c: { content: string }) => c.content),
        rerankTopN,
        cloudflareAccountId,
        cloudflareApiToken,
        rerankBudgetMs
      );
      if (ranking.length > 0) {
        return mergeWithReserved(mapRankedToChunks(
          ranking.map((r) => ({ originalIndex: r.index, score: r.score }))
        ));
      }
    } catch (cloudflareError) {
      console.warn('Cloudflare reranking failed, falling back to similarity:', cloudflareError);
    }
  }

  // Fallback to similarity-based selection
  return mergeWithReserved(fallbackToSimilarity());
}
