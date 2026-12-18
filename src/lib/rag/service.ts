import { APICallError, generateText } from 'ai';
import type { ModelMessage } from 'ai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { createChutes } from '@chutes-ai/ai-sdk-provider';
import { retrieveWithReranking } from './retriever';
import { buildContextBlock, buildSystemPrompt, formatSourcesForClient } from './prompt';
import { buildLinksBlock, expandLinkPlaceholders, stripUnverifiedLinks } from './officialLinks';
import { getVerifiedReplyGuide, getWritingGuideSuggestion } from './writingGuide';
import { normalizeQuery } from './queryNormalizer';
import { parseFollowUpQuestions } from './followUpParser';
import { ANSWER_WITH_DRAFT_REVIEW_INSTRUCTIONS, hasDraftingLeak, stripIssueMemoryNotes } from './visibleText';
import { ragTools } from './tools';
import { DEFAULT_OPENROUTER_CHAT_MODEL } from '../openrouter';
import { getOpenRouterChatRouting } from '../openrouter-routing';
import { reasoningSettings } from '../openrouter-reasoning';
import type { RetrievedChunk, RetrievalOptions, SourceReference } from './types';
import type { RelevanceQuality } from './prompt';
import { resolveVerifiedStatus } from '../status/resolve';

export interface PrepareQueryOptions {
  query: string;
  conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>;
  priorityDocIds?: number[];
  retrievalExperiment?: Pick<RetrievalOptions, 'catalogIntent' | 'supplementalQuery' | 'initialCount' | 'finalCount' | 'preferMaintainedStatus'>;
  llmProvider?: 'openrouter' | 'chutes';
  llmApiKey?: string;
  model?: string;
  embeddingProvider?: 'openrouter' | 'chutes';
  embeddingApiKey?: string;
  chutesAccessToken?: string;
  embeddingModel?: string;
  cohereApiKey?: string;
  /** Operator-configured form of address for this user. Discord only. */
  addressAs?: string;
  /**
   * Whether the caller will pass `create_knowledge_issue` to the model.
   * Must match the caller's actual tool list — see buildSystemPrompt's docs for
   * what goes wrong when the prompt describes a tool the model doesn't have.
   * Defaults to true.
   */
  issueToolAvailable?: boolean;
  /**
   * Cancels in-flight generation (and prevents the retry / fallback chain from
   * starting new ones). The Discord handler races processQuery against a timer;
   * without this the losing generation kept running and being billed.
   */
  abortSignal?: AbortSignal;
}

export interface PreparedQuery {
  systemPrompt: string;
  /**
   * The same prompt with the issue-tool section omitted.
   *
   * For re-asking WITHOUT tools after a turn spent itself on a tool call. Reusing
   * `systemPrompt` there would describe a tool the model is not being given,
   * which is the configuration that makes it write the call as visible prose —
   * and the client strips from that text to the end of the message, erasing the
   * very answer the retry was meant to recover. Always identical to
   * `systemPrompt` when the caller passed `issueToolAvailable: false`.
   */
  systemPromptNoTool: string;
  retrievedChunks: RetrievedChunk[];
  normalizedQuery: string;
  ragQuality: RelevanceQuality;
  avgSimilarity: number;
  sources: SourceReference[];
}

export interface ProcessQueryResult {
  text: string;
  sources: SourceReference[];
  followUpQuestions: string[] | null;
  toolCalls: Array<{ toolName: string; input: Record<string, string> }>;
  ragQuality: RelevanceQuality;
  finishReason: string;
  /** 1 normally; 2 when the first generation came back with no text and no tool call and was retried. */
  attempts: number;
  /** Model that produced `text`. Differs from the primary when the fallback chain was used. */
  model: string;
}

export async function prepareQuery(options: PrepareQueryOptions): Promise<PreparedQuery> {
  const normalizedQuery = normalizeQuery(options.query);

  const retrievalOptions: RetrievalOptions = {
    embeddingProvider: options.embeddingProvider || 'openrouter',
    embeddingApiKey: options.embeddingApiKey,
    chutesAccessToken: options.chutesAccessToken,
    embeddingModel: options.embeddingModel,
    cohereApiKey: options.cohereApiKey,
    priorityDocIds: options.priorityDocIds,
    ...options.retrievalExperiment,
  };

  const chunks = await retrieveWithReranking(normalizedQuery, retrievalOptions);
  const { context, quality, avgSimilarity } = buildContextBlock(chunks);
  // The prompt must only describe the issue tool when the caller will actually
  // pass it. Defaults to true: the Discord path always passes ragTools.
  const issueToolAvailable = options.issueToolAvailable ?? true;
  // Full link list only when the question is about support/community/links.
  const linksBlock = buildLinksBlock(normalizedQuery);
  const systemPrompt = buildSystemPrompt(context, chunks.length, options.addressAs, issueToolAvailable, linksBlock);
  // Only a second render when the tool was described; otherwise it is the same
  // string and building it twice would waste tokens for nothing.
  const systemPromptNoTool = issueToolAvailable
    ? buildSystemPrompt(context, chunks.length, options.addressAs, false, linksBlock)
    : systemPrompt;
  const sources = formatSourcesForClient(chunks);

  return {
    systemPrompt,
    systemPromptNoTool,
    retrievedChunks: chunks,
    normalizedQuery,
    ragQuality: quality,
    avgSimilarity,
    sources,
  };
}

const CHUTES_DEFAULT_MODEL = 'chutes-deepseek-ai-deepseek-v3-2-tee';

// Output budget. Whenever reasoning is ON this cap is SHARED with the thinking
// phase, and deepseek-v4-flash exhausts it before writing a single visible
// character on any non-trivial question (scripts/empty-reply-probe.ts,
// 2026-09-08: 11 of 15 runs empty or truncated at 1000; at 4000 the model
// reasoned for 16k chars and still returned nothing). Reasoning is disabled on
// the OpenRouter path below; it is NOT disabled on the Chutes path (that SDK
// exposes no switch), so with BOT_LLM_PROVIDER=chutes or OPENROUTER_REASONING=on
// the sharing problem is back. Sized from the same probe: the longest good
// answer with reasoning off used ~800 tokens (arm B).
export const MAX_OUTPUT_TOKENS = 1500;

// Reasoning toggle lives in src/lib/openrouter-reasoning.ts so the bot's digest
// services can share it without importing this module's Supabase chain.

const DEFAULT_FALLBACK_MODELS: Record<string, string[]> = {
  openrouter: [
    'qwen/qwen3-32b',
    'mistralai/mistral-small-3.2-24b-instruct',
  ],
  chutes: [
    'chutes-qwen-qwen3-32b',
    'chutes-chutesai-mistral-small-3-2-24b-instruct-2506',
  ],
};

function getFallbackModels(llmProvider: string): string[] {
  const envModels = process.env.BOT_FALLBACK_MODELS;
  if (envModels) return envModels.split(',').map((m) => m.trim()).filter(Boolean);
  return DEFAULT_FALLBACK_MODELS[llmProvider] || DEFAULT_FALLBACK_MODELS.openrouter;
}

/**
 * Convert a Chutes slug to its URL form for the AI SDK provider.
 */
function getChuteUrl(slug: string): string {
  if (slug.startsWith('http://') || slug.startsWith('https://')) return slug;
  return `https://${slug}.chutes.ai`;
}

export async function processQuery(
  options: PrepareQueryOptions & { deadline?: number; imageUrls?: URL[] },
): Promise<ProcessQueryResult> {
  const imageUrls = options.imageUrls ?? [];
  const hasImages = imageUrls.length > 0;
  const issueToolAvailable = !hasImages && (options.issueToolAvailable ?? true);
  const previousQuestion = options.conversationHistory.slice().reverse().find(message => message.role === 'user')?.content;
  const verified = hasImages ? null
    : await resolveVerifiedStatus(options.query, previousQuestion, options.abortSignal);
  if (verified) {
    const writingGuide = getVerifiedReplyGuide(options.query);
    return {
      ...verified, followUpQuestions: null, toolCalls: [],
      text: writingGuide ? `${verified.text}\n\n${writingGuide}` : verified.text,
      ragQuality: verified.sources.length > 0 ? 'high' : 'none',
      finishReason: 'stop', attempts: 0, model: 'verified-status',
    };
  }
  const t0 = Date.now();
  const prepared = await prepareQuery({ ...options, issueToolAvailable });
  console.log(`[processQuery] prepareQuery took ${Date.now() - t0}ms`);

  const llmProvider = options.llmProvider || 'openrouter';
  const defaultModel = llmProvider === 'chutes' ? CHUTES_DEFAULT_MODEL : DEFAULT_OPENROUTER_CHAT_MODEL;
  const primaryModel = options.model || process.env.BOT_MODEL || defaultModel;

  // All queries go to the LLM — the personality and system prompt handle
  // both casual interactions (jokes, banter) and low-relevance knowledge
  // questions. The LOW RELEVANCE WARNING injected into the context block
  // guards against hallucination on topics without good documentation.

  const messages: ModelMessage[] = [
    ...options.conversationHistory,
    {
      role: 'user',
      content: hasImages
        ? [
            { type: 'text', text: options.query },
            ...imageUrls.map((image) => ({ type: 'image' as const, image })),
          ]
        : options.query,
    },
  ];

  // The text fallback chain includes models that cannot consume images.
  const modelsToTry = hasImages
    ? [DEFAULT_OPENROUTER_CHAT_MODEL]
    : [...new Set([primaryModel, ...getFallbackModels(llmProvider)])];
  const imageInstruction = hasImages
    ? '\n\nUse the attached images as evidence for what is visible. Distinguish your observations from claims supported by the documentation.'
    : '';
  const providerRouting = llmProvider === 'openrouter' ? getOpenRouterChatRouting() : undefined;
  let lastError: unknown;
  let lastEmpty: ProcessQueryResult | undefined;

  for (const [index, model] of modelsToTry.entries()) {
    options.abortSignal?.throwIfAborted();
    const hasFallback = index < modelsToTry.length - 1;
    // Share the remaining time with the rest of the chain, including any retry
    // on this model. The final model can use the rest of the caller's deadline.
    const modelTimeout = hasFallback && options.deadline !== undefined
      ? AbortSignal.timeout(Math.max(0, Math.floor((options.deadline - performance.now()) / 2)))
      : undefined;
    const modelSignal = modelTimeout && options.abortSignal
      ? AbortSignal.any([modelTimeout, options.abortSignal])
      : modelTimeout ?? options.abortSignal;
    try {
      const modelId = llmProvider === 'chutes' ? getChuteUrl(model) : model;
      // Both providers return AI SDK-compatible models; Chutes types include
      // Promise<LanguageModelV2> which confuses the union — cast is safe.
      // `reasoning` is passed as a raw setting: the SDK type wants max_tokens/effort
      // even for the pure-disable case, which the OpenRouter API does not.
      const openrouterSettings: Record<string, unknown> = {};
      if (providerRouting) openrouterSettings.provider = providerRouting;
      Object.assign(openrouterSettings, reasoningSettings());
      const openrouter = createOpenRouter({ apiKey: options.llmApiKey });
      const aiModel = llmProvider === 'chutes'
        ? createChutes({ apiKey: options.llmApiKey })(modelId) as Parameters<typeof generateText>[0]['model']
        : openrouter(modelId, openrouterSettings as Parameters<typeof openrouter>[1]);

      const generateOnce = async (attempt: number) => {
        const t1 = Date.now();
        modelSignal?.throwIfAborted();
        const result = await generateText({
          model: aiModel,
          system: `${prepared.systemPrompt}${imageInstruction}\n\n${ANSWER_WITH_DRAFT_REVIEW_INSTRUCTIONS}`,
          messages,
          // Honour the flag rather than hardcoding. `issueToolAvailable: false`
          // previously type-checked here and silently produced the mismatch in
          // the opposite direction: a prompt saying "you have no issue-filing
          // tool" while the model was handed one. The two must never disagree.
          ...(issueToolAvailable ? { tools: ragTools } : {}),
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          abortSignal: modelSignal,
        });
        modelSignal?.throwIfAborted();
        const parsed = parseFollowUpQuestions(result.text);
        const draftingLeak = hasDraftingLeak(parsed.cleanText);
        const questions = draftingLeak ? null : parsed.questions;
        // Unmarked drafting has no reliable end boundary. Discard the reply so
        // the empty-answer retry and fallback can recover without showing it.
        const answerText = draftingLeak ? '' : stripIssueMemoryNotes(parsed.cleanText);
        // Safety net: drop made-up chat/social/lookalike links (issue #155).
        const stripped = stripUnverifiedLinks(expandLinkPlaceholders(answerText));
        if (stripped.removed.length) console.warn('[processQuery] removed unverified links:', stripped.removed);
        const cleanText = stripped.text;
        const toolCalls = (result.toolCalls || []).map((tc) => ({
          toolName: tc.toolName,
          input: tc.input as Record<string, string>,
        }));
        // The flat `reasoningTokens` is deprecated but some provider paths may
        // still populate only that one; this line is the production instrument
        // for the #122 failure mode, so it must not read 0 when reasoning is on.
        const reasonTok = result.usage.outputTokenDetails?.reasoningTokens
          ?? result.usage.reasoningTokens ?? 0;
        console.log(
          `[processQuery] generateText (${model}) attempt=${attempt} took ${Date.now() - t1}ms ` +
          `finish=${result.finishReason} text=${cleanText.trim().length}ch tools=${toolCalls.length} draftingLeak=${draftingLeak} ` +
          `outTok=${result.usage.outputTokens ?? '?'} reasonTok=${reasonTok}`,
        );
        return { cleanText, questions, draftReview: parsed.draftReview, toolCalls, finishReason: String(result.finishReason) };
      };

      const isEmpty = (g: Awaited<ReturnType<typeof generateOnce>>) =>
        !g.cleanText.trim() && g.toolCalls.length === 0;

      // A reply with no text and no tool call is undeliverable (the Discord
      // handler renders it as a placeholder). Sampling is non-deterministic (in
      // production the same prompt failed four times, then answered in full),
      // so one retry on the same model is cheap insurance before moving on.
      let gen = await generateOnce(1);
      let attempts = 1;
      if (isEmpty(gen) && !modelSignal?.aborted) {
        console.warn(`[processQuery] empty reply from ${model} (finish=${gen.finishReason}), retrying once`);
        gen = await generateOnce(2);
        attempts = 2;
      }

      const guide = getWritingGuideSuggestion(options.query, gen.draftReview);
      const out: ProcessQueryResult = {
        text: guide && gen.cleanText.trim() ? `${gen.cleanText}\n\n${guide}` : gen.cleanText,
        sources: prepared.sources,
        followUpQuestions: gen.questions,
        toolCalls: gen.toolCalls,
        ragQuality: prepared.ragQuality,
        finishReason: gen.finishReason,
        attempts,
        model,
      };

      // Two empties in a row is a failure of this model, just not a thrown one:
      // hand over to the fallback chain like an exception would. If every model
      // comes back empty, return the last empty result rather than throwing, so
      // the handler can still say something honest.
      if (isEmpty(gen)) {
        console.warn(`[processQuery] ${model} returned empty twice, trying next fallback`);
        lastEmpty = out;
        continue;
      }
      return out;
    } catch (error) {
      // A cancelled request must not cascade into three more paid attempts.
      if (options.abortSignal?.aborted) throw error;
      lastError = error;
      const status = APICallError.isInstance(error) ? error.statusCode : undefined;
      const failure = modelTimeout?.aborted ? 'timed out' : status ? `failed (HTTP ${status})` : 'failed';
      console.error(`Model ${model} ${failure}, ${hasFallback ? 'trying next fallback...' : 'no more fallbacks'}`);
    }
  }

  if (lastEmpty) return lastEmpty;
  throw lastError;
}
