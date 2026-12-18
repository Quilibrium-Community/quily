'use client';

import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useWelcomeEffects } from '@/src/hooks/useWelcomeEffects';
import { useShowFollowUpQuestions } from '@/src/hooks/useShowFollowUpQuestions';
import { useShowExampleQuestions } from '@/src/hooks/useShowExampleQuestions';
import { useShowHomepageShortcuts } from '@/src/hooks/useShowHomepageShortcuts';
import { MessageBubble } from './MessageBubble';
import { ThinkingProcess, ThinkingStep } from './ThinkingProcess';
import { useScrollAnchor } from '@/src/hooks/useScrollAnchor';
import type { UIMessage } from '@ai-sdk/react';
import { Logo } from '@/src/components/ui/Logo';
import { Icon } from '@/src/components/ui/Icon';
import { EXAMPLE_QUESTION_GROUPS } from '@/src/lib/chat/exampleQuestions';

type ChatStatus = 'submitted' | 'streaming' | 'ready' | 'error';

interface RateLimitError {
  message: string;
  retryAfter: number;
}

interface MessageListProps {
  conversationId: string | null;
  quickActionsDisabled?: boolean;
  messages: UIMessage[];
  status: ChatStatus;
  error: Error | null;
  /** Mid-stream error surfaced via `data-error` SSE part (RAG fail, LLM error, empty response) */
  streamError?: { source: string; message: string } | null;
  rateLimitError?: RateLimitError | null;
  onQuickAction?: (command: string) => void;
  thinkingSteps?: ThinkingStep[];
  followUpQuestions?: string[];
  followUpImageMessageId?: string;
  onClearFollowUpImage?: () => void;
  /** URL of auto-created GitHub issue from a correction */
  correctionIssueUrl?: string | null;
  /** RAG quality signal for confidence callout */
  ragQuality?: 'high' | 'low' | 'none' | null;
}

/**
 * Quick action buttons for the empty chat state
 */
const QUICK_ACTIONS = [
  { command: '/help', label: 'Help', icon: 'help-circle', description: 'See available commands' },
  { command: '/examples', label: 'Examples', icon: 'list', description: 'Example questions' },
  { command: '/sources', label: 'Sources', icon: 'book-open', description: 'View knowledge sources' },
];

const exampleButtonClass = 'min-h-11 rounded-xl border border-border bg-bg-elevated text-text-primary transition-[border-color,box-shadow,background-color] enabled:hover:border-text-brand/30 enabled:hover:shadow-md dark:enabled:hover:border-border dark:enabled:hover:bg-hover-strong dark:enabled:hover:shadow-none disabled:opacity-60';

/**
 * Scrollable message list with auto-scroll behavior.
 *
 * Features:
 * - Auto-scrolls during streaming (only if user is at bottom)
 * - Shows typing indicator during streaming
 * - Displays error messages
 * - Empty state for new conversations
 * - Resumes reading at the last visible message in each conversation
 */
export function MessageList({ conversationId, quickActionsDisabled, messages, status, error, streamError, rateLimitError, onQuickAction, thinkingSteps = [], followUpQuestions = [], followUpImageMessageId, onClearFollowUpImage, correctionIssueUrl, ragQuality }: MessageListProps) {
  const [exampleGroup, setExampleGroup] = useState(0);
  const exampleListId = useId();
  const { scrollRef, showJump, jumpToLatest, onWheel, onTouchStart, onTouchMove } =
    useScrollAnchor(conversationId, messages.length > 0, messages);

  // Home screen style (Settings > Appearance). Effects render only after the
  // stored choice is read, so Minimal users never see them flash in.
  const [welcomeEffects, , welcomeEffectsHydrated] = useWelcomeEffects();
  const showEffects = welcomeEffectsHydrated && welcomeEffects;
  const [showFollowUpQuestions, , followUpPreferenceHydrated] = useShowFollowUpQuestions();
  const [showExampleQuestions, , examplePreferenceHydrated] = useShowExampleQuestions();
  const [showHomepageShortcuts, , shortcutPreferenceHydrated] = useShowHomepageShortcuts();
  const examplesVisible = examplePreferenceHydrated && showExampleQuestions;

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

  const lastSeenMessage = useRef(lastMessage?.id);
  useLayoutEffect(() => {
    if (lastMessage?.role === 'user' && lastMessage.id !== lastSeenMessage.current) jumpToLatest();
    lastSeenMessage.current = lastMessage?.id;
  }, [lastMessage, jumpToLatest]);

  // Keep the composer at the same edge while the welcome content scrolls.
  if (messages.length === 0 && !isStreaming) {
    return (
      <div
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain bg-bg-base p-3 chat-scrollbar sm:p-6 in-[.chat-panel]:max-lg:bg-transparent in-[.welcome-screen]:bg-transparent"
      >
        {/* Centered content area */}
        <div className="relative mx-auto my-auto w-full max-w-xl py-4">
          <div className="text-center text-text-muted">
            <div className="flex items-start justify-center gap-1 mb-2">
              <Logo height={56} animated={showEffects} />
            </div>
            {onQuickAction && examplesVisible && (
              <div id={exampleListId} aria-live="polite" className="mx-auto mt-5 flex max-w-lg flex-wrap justify-center gap-2">
                {EXAMPLE_QUESTION_GROUPS[exampleGroup].questions.map((question, index, questions) => {
                  const example = (
                    <button key={question} type="button" disabled={quickActionsDisabled} onClick={() => onQuickAction(question)}
                      className={`${exampleButtonClass} min-w-0 max-w-full px-3 py-2 text-base sm:text-sm`}>
                      {question}
                    </button>
                  );
                  if (index !== questions.length - 1) return example;
                  return (
                    <div key="last-example" className="flex min-w-0 max-w-full items-center gap-2">
                      {example}
                      <button type="button" aria-label="Show more example questions" aria-controls={exampleListId}
                        onClick={() => setExampleGroup((group) => (group + 1) % EXAMPLE_QUESTION_GROUPS.length)}
                        className={`${exampleButtonClass} grid size-11 shrink-0 place-items-center`}>
                        <Icon name="refresh-cw" size={17} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            {onQuickAction && shortcutPreferenceHydrated && showHomepageShortcuts && (
              <div className="mb-4 mt-4 flex flex-wrap justify-center gap-2">
                {QUICK_ACTIONS.map((action) => (
                    <button
                      key={action.command}
                      type="button"
                      disabled={quickActionsDisabled}
                      onClick={() => onQuickAction(action.command)}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 py-2 text-base text-text-secondary transition-colors enabled:hover:bg-bg-elevated enabled:hover:text-text-primary enabled:hover:shadow-sm dark:enabled:hover:shadow-none dark:enabled:hover:bg-hover-strong disabled:opacity-60 sm:text-sm"
                    >
                      <span aria-hidden="true" className="text-accent">
                        <Icon name={action.icon} size={16} />
                      </span>
                      {action.label}
                    </button>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    );
  }

  return (
    <div className="chat-transcript relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        onWheel={onWheel}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        tabIndex={0}
        role="region"
        aria-label="Conversation messages"
        className="chat-transcript-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain bg-bg-base px-4 py-5 chat-scrollbar sm:px-6 sm:py-7 [overflow-anchor:none]"
      >
        <div className="mx-auto max-w-3xl">
          {messages.map((message, index) => {
            const isLastAssistant = index === messages.length - 1 && message.role === 'assistant';
            const isCurrentlyStreaming = isStreaming && isLastAssistant;
            // Only show follow-ups on the last assistant message when not streaming
            const showFollowUps = followUpPreferenceHydrated && showFollowUpQuestions
              && isLastAssistant && !isStreaming && followUpQuestions.length > 0;
            const showCorrectionIssue = isLastAssistant && !isStreaming && !!correctionIssueUrl;
            const showRagQuality = isLastAssistant && !isStreaming;

            return (
              <div key={message.id} data-chat-message={message.id} tabIndex={-1} className="flow-root rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                <MessageBubble
                  message={message}
                  questionMessage={message.role === 'assistant' && messages[index - 1]?.role === 'user' ? messages[index - 1] : undefined}
                  isStreaming={isCurrentlyStreaming}
                  followUpQuestions={showFollowUps ? followUpQuestions : undefined}
                  onClearFollowUpImage={!isStreaming && message.id === followUpImageMessageId ? onClearFollowUpImage : undefined}
                  onFollowUpSelect={showFollowUps && !quickActionsDisabled ? onQuickAction : undefined}
                  correctionIssueUrl={showCorrectionIssue ? correctionIssueUrl : undefined}
                  ragQuality={showRagQuality ? ragQuality : undefined}
                />
              </div>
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
        </div>
      </div>
      {showJump && (
        <button type="button" aria-label="Jump to latest message" onClick={() => {
          jumpToLatest();
          scrollRef.current?.focus({ preventScroll: true });
        }}
          className="chat-jump absolute bottom-2 left-1/2 z-20 grid size-11 -translate-x-1/2 place-items-center rounded-full border border-border bg-bg-elevated text-text-primary shadow-md hover:bg-active">
          <Icon name="arrow-down" size={20} />
        </button>
      )}
    </div>
  );
}
