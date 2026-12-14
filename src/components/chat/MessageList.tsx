'use client';

import { useEffect, useRef, useCallback } from 'react';
import { NetworkBackground } from './NetworkBackground';
import { useWelcomeEffects } from '@/src/hooks/useWelcomeEffects';
import { useShowFollowUpQuestions } from '@/src/hooks/useShowFollowUpQuestions';
import { MessageBubble } from './MessageBubble';
import { ThinkingProcess, ThinkingStep } from './ThinkingProcess';
import { ChatInput } from './ChatInput';
import { useScrollAnchor } from '@/src/hooks/useScrollAnchor';
import type { UIMessage } from '@ai-sdk/react';
import { Logo } from '@/src/components/ui/Logo';
import { Tooltip } from '@/src/components/ui/Tooltip';

type ChatStatus = 'submitted' | 'streaming' | 'ready' | 'error';

interface RateLimitError {
  message: string;
  retryAfter: number;
}

interface MessageListProps {
  messages: UIMessage[];
  status: ChatStatus;
  error: Error | null;
  /** Mid-stream error surfaced via `data-error` SSE part (RAG fail, LLM error, empty response) */
  streamError?: { source: string; message: string } | null;
  rateLimitError?: RateLimitError | null;
  onQuickAction?: (command: string) => void;
  thinkingSteps?: ThinkingStep[];
  followUpQuestions?: string[];
  /** URL of auto-created GitHub issue from a correction */
  correctionIssueUrl?: string | null;
  /** RAG quality signal for confidence callout */
  ragQuality?: 'high' | 'low' | 'none' | null;
  /** Input props for embedding in empty state */
  inputProps?: {
    onSubmit: (text: string) => void;
    onStop: () => void;
    isStreaming: boolean;
    disabled: boolean;
    disabledMessage?: string;
  };
}

/** Throttle interval for scroll updates during streaming (ms) */
const SCROLL_THROTTLE_MS = 100;

/**
 * Quick action buttons for the empty chat state
 */
const QUICK_ACTIONS = [
  { command: '/help', label: 'Help', description: 'See available commands' },
  { command: '/examples', label: 'Examples', description: 'Example questions' },
  { command: '/sources', label: 'Sources', description: 'View knowledge sources' },
];

/**
 * Scrollable message list with auto-scroll behavior.
 *
 * Features:
 * - Auto-scrolls during streaming (only if user is at bottom)
 * - Shows typing indicator during streaming
 * - Displays error messages
 * - Empty state for new conversations
 * - Throttled scroll updates during streaming to reduce layout thrashing
 */
export function MessageList({ messages, status, error, streamError, rateLimitError, onQuickAction, thinkingSteps = [], followUpQuestions = [], correctionIssueUrl, ragQuality, inputProps }: MessageListProps) {
  const {
    scrollRef,
    anchorRef,
    isAtBottom,
    scrollToBottomImmediate,
  } = useScrollAnchor();

  // Home screen style (Settings > Appearance). Effects render only after the
  // stored choice is read, so Minimal users never see them flash in.
  const [welcomeEffects, , welcomeEffectsHydrated] = useWelcomeEffects();
  const showEffects = welcomeEffectsHydrated && welcomeEffects;
  const [showFollowUpQuestions, , followUpPreferenceHydrated] = useShowFollowUpQuestions();

  const isStreaming = status === 'streaming' || status === 'submitted';

  // The assistant message object is added to `messages` as soon as the first stream part
  // arrives (sources, text-start, data-* parts), which can be seconds before the first
  // actual text token. Track whether the last assistant message has produced any visible
  // text yet, so the thinking indicator stays on screen until the first token paints
  // instead of vanishing into an empty bubble during that gap.
  const lastMessage = messages[messages.length - 1];
  const lastAssistantHasText =
    lastMessage?.role === 'assistant' &&
    (lastMessage.parts ?? []).some(
      (part) => part.type === 'text' && part.text.trim().length > 0
    );

  // Throttle refs for scroll during streaming
  const lastScrollTime = useRef<number>(0);
  const scrollThrottleRef = useRef<NodeJS.Timeout | null>(null);

  // Throttled scroll function for streaming
  const throttledScroll = useCallback(() => {
    const now = Date.now();
    if (now - lastScrollTime.current >= SCROLL_THROTTLE_MS) {
      scrollToBottomImmediate();
      lastScrollTime.current = now;
    } else if (!scrollThrottleRef.current) {
      // Schedule a scroll at the end of the throttle window
      scrollThrottleRef.current = setTimeout(() => {
        scrollToBottomImmediate();
        lastScrollTime.current = Date.now();
        scrollThrottleRef.current = null;
      }, SCROLL_THROTTLE_MS - (now - lastScrollTime.current));
    }
  }, [scrollToBottomImmediate]);

  // Cleanup throttle timeout on unmount
  useEffect(() => {
    return () => {
      if (scrollThrottleRef.current) {
        clearTimeout(scrollThrottleRef.current);
      }
    };
  }, []);

  // Auto-scroll when streaming and user is at bottom (throttled)
  useEffect(() => {
    if (isStreaming && isAtBottom) {
      throttledScroll();
    }
  }, [messages, isStreaming, isAtBottom, throttledScroll]);

  // Scroll to bottom when new message is added (user sends message)
  useEffect(() => {
    if (messages.length > 0) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage.role === 'user') {
        scrollToBottomImmediate();
      }
    }
  }, [messages.length, scrollToBottomImmediate]);

  // Empty state - centered welcome with embedded input
  if (messages.length === 0 && !isStreaming) {
    return (
      <div
        ref={scrollRef}
        className="relative isolate flex-1 overflow-y-auto overflow-x-hidden p-4 flex flex-col bg-bg-base chat-scrollbar"
      >
        {/* Decorative dot grid that links up near the pointer (Settings > Appearance > Home screen) */}
        {showEffects && (
          <div className="welcome-bg" aria-hidden="true">
            <NetworkBackground />
          </div>
        )}
        {/* Centered content area */}
        <div className="relative flex-1 flex items-center justify-center">
          <div className={`${showEffects ? 'welcome-glow ' : ''}text-center text-text-muted w-full max-w-xl px-4`}>
            <div className="flex items-start justify-center gap-1 mb-2">
              <Logo height={56} animated={showEffects} />
            </div>
            <p className="mb-6">Ask a question about Quilibrium to get started</p>

            {/* Quick action buttons */}
            {onQuickAction && (
              <div className="flex flex-wrap justify-center gap-2 mb-10">
                {QUICK_ACTIONS.map((action) => (
                  <Tooltip key={action.command} content={action.description}>
                    <button
                      type="button"
                      onClick={() => onQuickAction(action.command)}
                      className="min-h-11 cursor-pointer rounded-full border border-border-strong bg-bg-elevated px-4 py-2 text-base text-text-secondary shadow-sm transition-colors hover:bg-hover-strong hover:text-text-primary sm:min-h-0 sm:text-sm"
                    >
                      {action.label}
                    </button>
                  </Tooltip>
                ))}
              </div>
            )}

            {/* Embedded chat input */}
            {inputProps && (
              <ChatInput
                onSubmit={inputProps.onSubmit}
                onStop={inputProps.onStop}
                isStreaming={inputProps.isStreaming}
                disabled={inputProps.disabled}
                disabledMessage={inputProps.disabledMessage}
                embedded
              />
            )}
          </div>
        </div>

        {/* Footer with disclaimers */}
        <div className="text-center py-4">
          <p className="text-xs text-text-subtle">
            This app is unofficial and not endorsed by Quilibrium Inc.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      className="flex-1 overflow-y-auto p-4 bg-bg-base chat-scrollbar"
    >
      <div className="max-w-3xl mx-auto">
        {messages.map((message, index) => {
          const isLastAssistant = index === messages.length - 1 && message.role === 'assistant';
          const isCurrentlyStreaming = isStreaming && isLastAssistant;
          // Only show follow-ups on the last assistant message when not streaming
          const showFollowUps = followUpPreferenceHydrated && showFollowUpQuestions
            && isLastAssistant && !isStreaming && followUpQuestions.length > 0;
          const showCorrectionIssue = isLastAssistant && !isStreaming && !!correctionIssueUrl;
          const showRagQuality = isLastAssistant && !isStreaming;

          return (
            <MessageBubble
              key={message.id || index}
              message={message}
              questionMessage={message.role === 'assistant' && messages[index - 1]?.role === 'user' ? messages[index - 1] : undefined}
              isStreaming={isCurrentlyStreaming}
              followUpQuestions={showFollowUps ? followUpQuestions : undefined}
              onFollowUpSelect={showFollowUps ? onQuickAction : undefined}
              correctionIssueUrl={showCorrectionIssue ? correctionIssueUrl : undefined}
              ragQuality={showRagQuality ? ragQuality : undefined}
            />
          );
        })}

        {/* Thinking indicator during streaming. Shows while the last message is still the
            user's, AND continues while the assistant message exists but hasn't emitted any
            text yet — closing the visible gap between the placeholder disappearing and the
            first token painting (RAG done, LLM still processing). */}
        {isStreaming && (
          messages.length === 0 ||
          lastMessage?.role === 'user' ||
          !lastAssistantHasText
        ) && (
          <ThinkingProcess steps={thinkingSteps} isVisible={true} />
        )}

        {/* Rate limit warning */}
        {rateLimitError && (
          <div className="flex justify-center mb-4">
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 rounded-lg px-4 py-3 max-w-md">
              <p className="font-medium flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Slow down
              </p>
              <p className="text-sm sm:text-xs mt-1">{rateLimitError.message}</p>
              <p className="text-sm sm:text-xs text-amber-600 dark:text-amber-400 mt-1">
                Try again in {rateLimitError.retryAfter} seconds
              </p>
            </div>
          </div>
        )}

        {/* Stream-level error from data-error SSE parts (RAG / LLM / empty response).
            Distinct from useChat's `error`, which only fires for fatal HTTP failures. */}
        {streamError && !rateLimitError && (
          <div className="flex justify-center mb-4">
            <div className="bg-red-100 dark:bg-red-900/20 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 rounded-lg px-4 py-3 max-w-md">
              <p className="font-medium">
                {streamError.source === 'empty-response' ? 'No response received' :
                 streamError.source === 'rag' ? 'Search failed' :
                 streamError.source === 'fallback-exhausted' ? 'All models unavailable' :
                 'Error'}
              </p>
              <p className="text-sm sm:text-xs mt-1">{streamError.message}</p>
              <p className="text-xs text-red-600/70 dark:text-red-400/60 mt-2 font-mono">
                source: {streamError.source}
              </p>
            </div>
          </div>
        )}

        {/* Error message */}
        {error && !rateLimitError && !streamError && (
          <div className="flex justify-center mb-4">
            <div className="bg-red-100 dark:bg-red-900/20 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 rounded-lg px-4 py-3 max-w-md">
              <p className="font-medium">Error</p>
              <p className="text-sm sm:text-xs mt-1">{error.message || 'An error occurred'}</p>
            </div>
          </div>
        )}

        {/* Invisible anchor for intersection observer */}
        <div ref={anchorRef} className="h-1" />
      </div>
    </div>
  );
}
