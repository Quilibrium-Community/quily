'use client';

import { useEffect, useLayoutEffect, useCallback, useMemo, useState, useRef } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import type { UIMessage } from '@ai-sdk/react';
import { MessageList } from './MessageList';
import { ChatInput } from './ChatInput';
import { ProviderSetup } from './ProviderSetup';
import { ChatSkeleton } from '@/src/components/ui/Skeleton';
import { useConversationStore, Message } from '@/src/stores/conversationStore';
import { useChutesSession } from '@/src/hooks/useChutesSession';
import { useLocalStorage } from '@/src/hooks/useLocalStorage';
import { getChutesExternalApiKey } from '@/src/lib/chutesApiKey';
import {
  hasImageAttachment,
  hasImageBytes,
  MAX_IMAGE_CHAT_BODY_BYTES,
  messagesForChatRequest,
  removeImageBytes,
  supportsChatImages,
  type ChatImage,
} from '@/src/lib/chat/imageAttachment';
import type { ThinkingStep } from './ThinkingProcess';

interface ChatContainerProps {
  providerId: string;
  onProviderChange: (providerId: string) => void;
  apiKey: string;
  onApiKeyChange: (key: string) => void;
  model: string;
  conversationId: string | null;
  /** Turnstile token from parent (null = not yet verified, string = verified) */
  turnstileToken: string | null;
  /** Called after a fresh (non-empty) Turnstile token is sent, so a new one is fetched */
  onTurnstileTokenUsed?: () => void;
}

/** Whether free mode is enabled (server pays for all users) */
const isFreeMode = process.env.NEXT_PUBLIC_FREE_MODE === 'true';

/** Minimum interval between transcript writes during a streamed reply (ms) */
const STORE_UPDATE_INTERVAL_MS = 300;

/**
 * Status update from the API (matches server-side StatusUpdate).
 * Currently only 'search' step is shown - other steps flash too quickly to be visible.
 */
interface StatusUpdate {
  stepId: 'search';
  label: string;
  description?: string;
  status: 'pending' | 'active' | 'completed';
}

/**
 * Extract database IDs from the last assistant message's sources.
 * Format: "source-1-42" -> 42
 */
function extractPriorityDocIds(messages: UIMessage[]): number[] {
  const lastAssistant = messages.filter((m) => m.role === 'assistant').at(-1);
  if (!lastAssistant?.parts) return [];

  const docIds: number[] = [];
  for (const part of lastAssistant.parts) {
    if (part.type === 'source-url' && 'sourceId' in part) {
      const match = (part.sourceId as string).match(/^source-\d+-(\d+)$/);
      if (match) {
        const dbId = parseInt(match[1], 10);
        if (dbId > 0) docIds.push(dbId);
      }
    }
  }

  return [...new Set(docIds)];
}

function restoreMessages(stored: Message[]): UIMessage[] {
  return stored.map((msg) => {
    const parts: UIMessage['parts'] = [{ type: 'text', text: msg.content }];

    // Reconstruct source-url parts if sources were saved
    if (msg.sources && msg.sources.length > 0) {
      for (const source of msg.sources) {
        parts.push({
          type: 'source-url',
          sourceId: source.sourceId,
          url: source.url,
          title: source.title,
        } as UIMessage['parts'][number]);
      }
    }

    return {
      id: msg.id,
      role: msg.role,
      metadata: msg.hadImage ? { hadImage: true } : undefined,
      parts,
    };
  });
}

/**
 * Main chat container orchestrating useChat hook with UI components.
 *
 * - Manages chat state via useChat from AI SDK
 * - Syncs messages to conversation store
 * - Handles message submission and streaming
 * - Loads stored messages when switching conversations
 *
 * The page keys this component by chatRevision to remount on navigation while
 * preserving the chat instance when its first message creates a conversation.
 */
export function ChatContainer({
  providerId,
  onProviderChange,
  apiKey,
  onApiKeyChange,
  model,
  conversationId,
  turnstileToken,
  onTurnstileTokenUsed,
}: ChatContainerProps) {
  const updateMessages = useConversationStore((state) => state.updateMessages);
  const addConversation = useConversationStore((state) => state.addConversation);
  const [storedConversation] = useState(() =>
    useConversationStore.getState().conversations.find((conversation) => conversation.id === conversationId)
  );
  const [initialMessages] = useState(() => restoreMessages(storedConversation?.messages ?? []));

  // Effective conversation id. Seeded from the prop, but when the user sends the
  // first message from the empty state (prop is null) we create the conversation
  // lazily and adopt its id here. It's kept in BOTH a ref and state:
  // - the ref is read synchronously in handleSubmit (to avoid creating twice and
  //   to have the id available before the first render commits);
  // - the state is a dependency of the persistence effect, so that effect
  //   deterministically re-runs once the id is born and saves the messages.
  //   (A ref alone doesn't trigger the effect, which caused an intermittent
  //   "first chat not saved" race.)
  const effectiveIdRef = useRef<string | null>(conversationId);
  const [effectiveId, setEffectiveId] = useState<string | null>(conversationId);
  // Adopt the id assigned by the store when the first message creates the chat.
  if (conversationId && conversationId !== effectiveIdRef.current) {
    effectiveIdRef.current = conversationId;
  }
  useEffect(() => {
    if (conversationId && conversationId !== effectiveId) {
      setEffectiveId(conversationId);
    }
  }, [conversationId, effectiveId]);
  const { isSignedIn: isChutesSignedIn, loading: chutesLoading, authMethod } = useChutesSession();
  const [chutesEmbeddingModel] = useLocalStorage<string>('chutes-embedding-model', '');

  // Free mode: track if server credits are exhausted (triggers fallback to ProviderSetup)
  const [freeCreditsExhausted, setFreeCreditsExhausted] = useState(false);

  // Thinking process steps state
  const [thinkingSteps, setThinkingSteps] = useState<ThinkingStep[]>([]);

  // Follow-up questions state (keyed by message ID, but we only need the latest)
  const [followUpQuestions, setFollowUpQuestions] = useState<string[]>([]);

  // Correction issue URL (when user reports a correction and an issue is auto-created)
  const [correctionIssueUrl, setCorrectionIssueUrl] = useState<string | null>(null);

  // RAG quality signal from the API (ephemeral — not persisted across sessions)
  const [ragQuality, setRagQuality] = useState<'high' | 'low' | 'none' | null>(
    () => storedConversation?.messages.findLast((message) => message.role === 'assistant')?.ragQuality ?? null
  );

  // Turnstile token comes from parent (page.tsx) so it persists across chat switches.
  // Use a ref so the transport closure always reads the latest value.
  const turnstileTokenRef = useRef<string | null>(turnstileToken);
  turnstileTokenRef.current = turnstileToken;

  // Has user been verified by Turnstile?
  const isVerified = turnstileToken !== null;

  // Get external Chutes API key if available
  const chutesExternalApiKey = useMemo(() => {
    if (providerId !== 'chutes') return null;
    return getChutesExternalApiKey();
  }, [providerId, authMethod]); // Re-compute when authMethod changes

  const storeUpdateTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingStoreUpdate = useRef<(() => void) | null>(null);
  const savedUserTurn = useRef<string | undefined>(initialMessages.findLast((message) => message.role === 'user')?.id);

  // Handle status updates from the API stream
  const handleStatusUpdate = useCallback((update: StatusUpdate) => {
    setThinkingSteps((prev) => {
      // Find if this step already exists
      const existingIndex = prev.findIndex((s) => s.id === update.stepId);

      const newStep: ThinkingStep = {
        id: update.stepId,
        label: update.label,
        description: update.description,
        status: update.status,
        icon: 'search', // Only search step is currently used
      };

      if (existingIndex >= 0) {
        // Update existing step
        const updated = [...prev];
        updated[existingIndex] = newStep;
        return updated;
      } else {
        // Add new step
        return [...prev, newStep];
      }
    });
  }, []);

  // Rate limit state
  const [rateLimitError, setRateLimitError] = useState<{
    message: string;
    retryAfter: number;
  } | null>(null);

  // Stream error state — populated from `data-error` SSE parts emitted by the route
  // when retrieval fails, the LLM errors, or the model returns an empty response.
  // Distinct from useChat's `error`, which only fires for fatal HTTP/network failures.
  const [streamError, setStreamError] = useState<{ source: string; message: string } | null>(null);
  const [freeModel, setFreeModel] = useState<string | null>(null);
  const lastRequestHadImage = useRef(false);
  const imageRequestRetryable = useRef(true);
  const supportsImages = supportsChatImages(
    isFreeMode ? 'openrouter' : providerId,
    isFreeMode ? freeModel : model
  );

  useEffect(() => {
    if (!isFreeMode) return;
    const controller = new AbortController();
    fetch('/api/bot-config', { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (!controller.signal.aborted) setFreeModel(data?.model ?? null); })
      .catch(() => { /* Keep the image picker disabled when the live model is unknown. */ });
    return () => controller.abort();
  }, []);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/chat',
        prepareSendMessagesRequest({ messages: reqMessages }) {
          const outgoing = messagesForChatRequest(reqMessages, supportsImages);
          const sendsImage = outgoing.some(hasImageBytes);
          lastRequestHadImage.current = sendsImage;
          imageRequestRetryable.current = true;
          const token = turnstileTokenRef.current;
          if (token) onTurnstileTokenUsed?.();
          return {
            body: {
              messages: outgoing,
              provider: providerId,
              apiKey,
              model: isFreeMode && sendsImage ? undefined : model,
              embeddingModel: providerId === 'chutes' ? chutesEmbeddingModel : undefined,
              chutesApiKey: chutesExternalApiKey || undefined,
              priorityDocIds: extractPriorityDocIds(reqMessages),
              // Use ref to get current token (avoids stale closure issue)
              turnstileToken: token || undefined,
            },
          };
        },
        // Custom fetch to handle rate limiting and free mode credit exhaustion
        fetch: async (url, options) => {
          // Clear any previous errors when making a new request
          setRateLimitError(null);
          setStreamError(null);

          if (lastRequestHadImage.current && typeof options?.body === 'string' &&
              new TextEncoder().encode(options.body).byteLength > MAX_IMAGE_CHAT_BODY_BYTES) {
            imageRequestRetryable.current = false;
            throw new Error('This chat is too large to send with an image. Start a new chat or stop including the image.');
          }
          const response = await fetch(url, options);

          if (response.status === 429) {
            const data = await response.json().catch(() => ({}));
            setRateLimitError({
              message: data.message || 'Too many requests. Please slow down.',
              retryAfter: data.retryAfter || 60,
            });
            // Throw to prevent useChat from processing further
            throw new Error(data.message || 'Rate limited');
          }

          // Free mode: detect credit exhaustion and fall back to ProviderSetup
          if (response.status === 402 && isFreeMode) {
            const data = await response.clone().json().catch(() => ({}));
            if (data.code === 'free_credits_exhausted') {
              setFreeCreditsExhausted(true);
              throw new Error(data.message || 'Free credits exhausted');
            }
          }

          if (lastRequestHadImage.current && response.status >= 400 && response.status < 500 && response.status !== 408) {
            imageRequestRetryable.current = false;
            const data = await response.json().catch(() => ({}));
            const message = response.status === 413
              ? 'This request is too large. Try a smaller image or start a new chat.'
              : 'The image request was rejected.';
            throw new Error(data.message || data.error || message);
          }

          return response;
        },
      }),
    [apiKey, model, providerId, chutesEmbeddingModel, chutesExternalApiKey, onTurnstileTokenUsed, supportsImages]
  );

  // Handle data parts from the stream (status updates and follow-up questions)
  const handleData = useCallback(
    (dataPart: { type: string; data: unknown }) => {
      // Check if this is a status update
      if (dataPart.type === 'data-status') {
        handleStatusUpdate(dataPart.data as StatusUpdate);
      }
      // Check if this is follow-up questions
      if (dataPart.type === 'data-follow-up') {
        const questions = dataPart.data;
        if (Array.isArray(questions) && questions.every((q) => typeof q === 'string')) {
          setFollowUpQuestions(questions as string[]);
        }
      }
      // Check if this is a correction issue notification
      if (dataPart.type === 'data-correction-issue') {
        const issueData = dataPart.data as { url?: string };
        if (issueData?.url) {
          setCorrectionIssueUrl(issueData.url);
        }
      }
      // Check if this is RAG quality data
      if (dataPart.type === 'data-rag-quality') {
        const qualityData = dataPart.data as { quality?: 'high' | 'low' | 'none' };
        if (qualityData?.quality) {
          setRagQuality(qualityData.quality);
        }
      }
      // Stream-level error (RAG fail, LLM error, empty response) — surface to the user
      if (dataPart.type === 'data-error') {
        const err = dataPart.data as { source?: string; message?: string };
        if (err?.message) {
          setStreamError({ source: err.source || 'unknown', message: err.message });
        }
      }
    },
    [handleStatusUpdate]
  );

  // Mount-stable id for useChat. Captured once so it does NOT change when we
  // lazily create a conversation on the first message (that would switch useChat
  // instances mid-send and drop the in-flight stream). The component remounts
  // via chatRevision in page.tsx whenever the user switches to a different
  // existing conversation, so capturing the initial value at mount is correct.
  const chatIdRef = useRef<string>(conversationId || 'new-chat');

  // Configure useChat with the transport and data handler
  const { messages, status, error, stop, sendMessage, setMessages, regenerate } = useChat({
    id: chatIdRef.current,
    messages: initialMessages,
    transport,
    onData: handleData,
  });

  // Determine if currently streaming
  const isStreaming = status === 'streaming' || status === 'submitted';

  // In free mode, access depends solely on whether credits are exhausted.
  // Don't fall through to the normal Chutes check (isChutesSignedIn is artificially true in free mode).
  const hasAccess = isFreeMode
    ? !freeCreditsExhausted
    : providerId === 'openrouter'
      ? apiKey.length > 0
      : isChutesSignedIn && Boolean(model);

  // Handle provider connection from setup flow
  const handleProviderConnect = useCallback(
    (nextProviderId: string, key: string) => {
      onProviderChange(nextProviderId);
      if (nextProviderId === 'openrouter') {
        onApiKeyChange(key);
      }
    },
    [onApiKeyChange, onProviderChange]
  );

  // Handle message submission
  const handleSubmit = useCallback(
    (text: string, image?: ChatImage) => {
      if (!hasAccess || !isVerified || isStreaming || chutesLoading || (image && !supportsImages)) return false;

      // Lazily create the conversation on the first message so we don't litter
      // the sidebar with empty conversations every time the user opens a fresh
      // chat. The remount key in page.tsx stays stable across this null -> id
      // transition, so useChat keeps its in-flight state and the message is not
      // lost.
      if (!effectiveIdRef.current) {
        const newId = addConversation();
        effectiveIdRef.current = newId;
        setEffectiveId(newId);
      }

      // Clear thinking steps, follow-up questions, correction URL, and RAG quality for new message
      setThinkingSteps([]);
      setFollowUpQuestions([]);
      setCorrectionIssueUrl(null);
      setRagQuality(null);

      if (image) setMessages(previous => previous.map(removeImageBytes));
      void sendMessage({ text, files: image ? [image] : undefined });
      return true;
    },
    [hasAccess, isVerified, isStreaming, chutesLoading, supportsImages, sendMessage, setMessages, addConversation]
  );

  // Handle stop generation
  const handleStop = useCallback(() => {
    stop();
  }, [stop]);

  const clearFollowUpImage = useCallback(() => {
    setMessages(previous => previous.map(removeImageBytes));
  }, [setMessages]);

  // Global Escape to stop streaming
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.defaultPrevented && e.key === 'Escape' && (status === 'streaming' || status === 'submitted')) {
        e.preventDefault();
        stop();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [status, stop]);

  // Keep the last visible reply snapshot when navigation unmounts the chat.
  useLayoutEffect(() => {
    return () => {
      if (storeUpdateTimeoutRef.current) clearTimeout(storeUpdateTimeoutRef.current);
      storeUpdateTimeoutRef.current = null;
      pendingStoreUpdate.current?.();
      pendingStoreUpdate.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    // Use the effective id (may have just been created lazily on first message)
    // rather than the prop, which can still be null for a fresh session.
    const persistId = effectiveId ?? effectiveIdRef.current;
    if (!persistId || messages.length === 0 || messages === initialMessages) return;

    const doUpdate = () => {
      if (!useConversationStore.getState().conversations.some(({ id }) => id === persistId)) return;
      // Convert UIMessage to store Message format
      const storeMessages: Message[] = messages.map((msg) => {
        // Extract text from parts
        const textContent =
          msg.parts
            ?.filter(
              (part): part is { type: 'text'; text: string } =>
                part.type === 'text'
            )
            .map((part) => part.text)
            .join('') || '';

        // Extract sources from parts
        const sources = msg.parts
          ?.filter(
            (part): part is { type: 'source-url'; sourceId: string; url: string; title?: string } =>
              part.type === 'source-url'
          )
          .map((part) => ({
            sourceId: part.sourceId,
            url: part.url,
            title: part.title,
          }));

        return {
          id: msg.id,
          role: msg.role as 'user' | 'assistant',
          content: textContent,
          hadImage: hasImageAttachment(msg) || undefined,
          sources: sources && sources.length > 0 ? sources : undefined,
        };
      });

      // Attach ragQuality to the last assistant message so it persists across sessions
      if (ragQuality) {
        for (let i = storeMessages.length - 1; i >= 0; i--) {
          if (storeMessages[i].role === 'assistant') {
            storeMessages[i].ragQuality = ragQuality;
            break;
          }
        }
      }

      updateMessages(persistId, storeMessages);
    };

    const userTurn = messages.findLast((message) => message.role === 'user')?.id;
    if (isStreaming && userTurn === savedUserTurn.current) {
      pendingStoreUpdate.current = doUpdate;
      storeUpdateTimeoutRef.current ??= setTimeout(() => {
        storeUpdateTimeoutRef.current = null;
        pendingStoreUpdate.current?.();
        pendingStoreUpdate.current = null;
      }, STORE_UPDATE_INTERVAL_MS);
    } else {
      if (storeUpdateTimeoutRef.current) clearTimeout(storeUpdateTimeoutRef.current);
      storeUpdateTimeoutRef.current = null;
      pendingStoreUpdate.current = null;
      savedUserTurn.current = userTurn;
      doUpdate();
    }
  }, [conversationId, effectiveId, messages, initialMessages, updateMessages, isStreaming, ragQuality]);

  const measureComposer = useCallback((composer: HTMLDivElement | null) => {
    const layout = composer?.parentElement;
    if (!composer || !layout) return;

    // Reserve room for the last message as the overlay grows with drafts and attachments.
    const sync = () => layout.style.setProperty('--composer-height', `${composer.offsetHeight}px`);
    sync();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(sync);
    observer.observe(composer, { box: 'border-box' });
    return () => observer.disconnect();
  }, []);

  // Show skeleton while Chutes session is loading to prevent flash of ProviderSetup
  if (providerId === 'chutes' && chutesLoading) {
    return <ChatSkeleton />;
  }

  // Show provider setup when no API key (or free credits exhausted)
  if (!hasAccess) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex-1 flex items-center justify-center overflow-auto">
          <ProviderSetup onConnect={handleProviderConnect} freeCreditsExhausted={freeCreditsExhausted} />
        </div>
      </div>
    );
  }

  // Disable input until Turnstile verification completes
  // For normal users: happens automatically in background (instant)
  // For suspicious users: need to complete checkbox challenge first
  const needsVerification = !isVerified;
  const latestImageMessage = supportsImages ? messages.findLast(hasImageAttachment) : undefined;
  const followUpImageMessageId = latestImageMessage && hasImageBytes(latestImageMessage) ? latestImageMessage.id : undefined;
  const canRetryImage = followUpImageMessageId && lastRequestHadImage.current && imageRequestRetryable.current &&
    (Boolean(error) || ['llm', 'ui-stream', 'empty-response'].includes(streamError?.source ?? ''));

  const inputProps = {
    onSubmit: handleSubmit,
    draftId: effectiveId,
    onStop: handleStop,
    isStreaming,
    supportsImages,
    onRetryImage: canRetryImage && !rateLimitError ? () => { void regenerate(); } : undefined,
    disabled: !hasAccess || chutesLoading || needsVerification,
    disabledMessage: needsVerification
      ? 'Verifying you are human...'
      : providerId === 'chutes'
        ? isChutesSignedIn
          ? 'Select a Chutes model to start chatting...'
          : 'Sign in with Chutes to start chatting...'
        : 'Enter your API key to start chatting...',
  };

  return (
    <div className="flex flex-col h-full min-h-0 min-w-0 relative">
      <MessageList
        conversationId={effectiveId}
        quickActionsDisabled={inputProps.disabled || isStreaming}
        messages={messages}
        status={status}
        error={error || null}
        streamError={streamError}
        rateLimitError={rateLimitError}
        onQuickAction={handleSubmit}
        thinkingSteps={thinkingSteps}
        followUpQuestions={followUpQuestions}
        followUpImageMessageId={followUpImageMessageId}
        onClearFollowUpImage={clearFollowUpImage}
        correctionIssueUrl={correctionIssueUrl}
        ragQuality={ragQuality}
      />
      <ChatInput key={effectiveId} ref={measureComposer} {...inputProps} />
    </div>
  );
}
