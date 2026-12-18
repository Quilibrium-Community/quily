'use client';

import { memo, useMemo } from 'react';
import { parseFollowUpQuestions } from '@/src/lib/rag/followUpParser';
import { TOOL_CALL_TEXT_REGEX as SHARED_TOOL_CALL_TEXT_REGEX } from '@/src/lib/rag/visibleText';
import { getCitedIndices, getSourceCitationIndex } from '@/src/lib/rag/utils';
import { expandLinkPlaceholders, PARTIAL_PLACEHOLDER_REGEX } from '@/src/lib/rag/officialLinks';
import { MarkdownRenderer } from './MarkdownRenderer';
import { SourcesCitation } from './SourcesCitation';
import { FollowUpQuestions } from './FollowUpQuestions';
import { AnswerFeedback } from './AnswerFeedback';
import { CopyButton } from '@/src/components/ui/CopyButton';
import { Icon } from '@/src/components/ui/Icon';
import { hasImageAttachment } from '@/src/lib/chat/imageAttachment';
import type { UIMessage } from '@ai-sdk/react';

interface MessageBubbleProps {
  message: UIMessage;
  questionMessage?: UIMessage;
  isStreaming?: boolean;
  followUpQuestions?: string[];
  onFollowUpSelect?: (question: string) => void;
  onClearFollowUpImage?: () => void;
  /** URL of auto-created GitHub issue from a correction */
  correctionIssueUrl?: string;
  /** RAG quality signal for confidence callout */
  ragQuality?: 'high' | 'low' | 'none' | null;
}

/**
 * Streaming-only regexes: strip partial follow-up blocks as they're being typed.
 * For completed messages, parseFollowUpQuestions() handles stripping with Zod validation.
 */

/** Partial ```json code fence during streaming */
const PARTIAL_FOLLOW_UP_REGEX = /```json\s*\n?\s*\[?[\s\S]*$/;

/** Partial bare JSON follow-up during streaming (json prefix optional) */
const PARTIAL_BARE_FOLLOW_UP_REGEX = /\n\s*(?:json\s*\n?\s*)?\["[^\]]*$/;

/**
 * Regex to strip raw tool call text that some models output instead of structured calls.
 * Catches garbage tokens, special unicode separators, and the JSON payload.
 * Examples:
 *   "فتรfunction<｜tool▁sep｜>create_knowledge_issue json {"title": "..."}"
 *   "kontsultatua nostfunction<｜tool▁sep｜>create_knowledge_issue json {"title": "..."}"
 */
// Imported, not redeclared. The server decides whether the user got an answer at
// all using this same rule, so a second copy here would let the two drift and the
// server would report success for text this component had already erased.
const TOOL_CALL_TEXT_REGEX = SHARED_TOOL_CALL_TEXT_REGEX;

/**
 * Partial tool call during streaming — catches the beginning of a tool call being typed.
 */
const PARTIAL_TOOL_CALL_REGEX = /[^\n]*create_knowledge_issue[^\n]*$/;

/**
 * Extract text content from UIMessage parts array.
 * UIMessage in AI SDK v6 uses parts[] instead of content string.
 * Also strips follow-up JSON block if present (complete or partial during streaming).
 *
 * For completed messages, delegates to parseFollowUpQuestions() which uses Zod
 * validation — only strips content that is actually a valid follow-up array.
 * This is safe regardless of whether followUpQuestions prop is populated
 * (e.g., when restoring chat history from sidebar).
 */
function getTextContent(message: UIMessage, isStreaming: boolean = false): string {
  if (!message.parts) return '';

  const textParts = message.parts
    .filter((part): part is { type: 'text'; text: string } => part.type === 'text')
    .map((part) => part.text);

  const fullText = textParts.join('');

  // Strip follow-up JSON block and raw tool call text from display
  // During streaming, also strip partial blocks that are being typed
  if (isStreaming) {
    return expandLinkPlaceholders(fullText)
      .replace(PARTIAL_PLACEHOLDER_REGEX, '')
      .replace(PARTIAL_FOLLOW_UP_REGEX, '')
      .replace(PARTIAL_BARE_FOLLOW_UP_REGEX, '')
      .replace(PARTIAL_TOOL_CALL_REGEX, '')
      .trimEnd();
  }

  // For completed messages, use the parser to safely strip follow-ups.
  // parseFollowUpQuestions validates with Zod before stripping, so
  // legitimate JSON output won't be removed.
  const { cleanText } = parseFollowUpQuestions(expandLinkPlaceholders(fullText));
  return cleanText.replace(TOOL_CALL_TEXT_REGEX, '').trimEnd();
}

/**
 * Extract source-url parts from UIMessage.
 */
function getSources(
  message: UIMessage,
  responseText: string
): Array<{ index: number; sourceId: string; url: string; title?: string }> {
  if (!message.parts) return [];

  // Show only sources whose citation index actually appears in the response text.
  // Retrieval runs on every message, so chunks are present even when the answer
  // didn't come from them (general-knowledge answers, banter). Listing them anyway
  // implies an attribution that isn't there. Mirrors bot/src/formatter.ts.
  const citedIndices = getCitedIndices(responseText);
  if (citedIndices.size === 0) return [];

  return message.parts
    .filter((part): part is { type: 'source-url'; sourceId: string; url: string; title?: string } =>
      part.type === 'source-url'
    )
    .map((part) => ({
      // sourceId is written as `source-${index}-${id}` in app/api/chat/route.ts
      index: getSourceCitationIndex(part.sourceId),
      sourceId: part.sourceId,
      url: part.url,
      title: part.title,
    }))
    .filter((s) => citedIndices.has(s.index))
    .sort((a, b) => a.index - b.index);
}

/**
 * Chat message bubble with role-based styling (Claude-style layout).
 *
 * - User messages: right-aligned, in a subtle box
 * - Assistant messages: full width, no box, copy button in footer
 *
 * Memoized to prevent re-renders when other messages in the list update.
 */
export const MessageBubble = memo(function MessageBubble({
  message,
  questionMessage,
  isStreaming = false,
  followUpQuestions,
  onFollowUpSelect,
  onClearFollowUpImage,
  correctionIssueUrl,
  ragQuality,
}: MessageBubbleProps) {
  const isUser = message.role === 'user';

  // Memoize text extraction to avoid recalculating on every render
  const textContent = useMemo(() => getTextContent(message, isStreaming), [message.parts, isStreaming]);
  const question = useMemo(() => questionMessage?.parts
    ?.map((part) => part.type === 'text' ? part.text : '')
    .join(''), [questionMessage]);
  const sources = useMemo(() => getSources(message, textContent), [message.parts, textContent]);

  // Determine if confidence warning should show:
  // Only for 'low' quality (chunks retrieved but weak match).
  // 'none' = no retrieval (casual chat) → no warning. 'high' = good match → no warning.
  const showConfidenceWarning = ragQuality === 'low';

  if (isUser) {
    const image = message.parts.find(part => part.type === 'file');
    return (
      <div className="flex justify-end mb-6">
        <div className="min-w-0 max-w-[85%] rounded-3xl rounded-br-md bg-hover-strong px-4 py-3 text-text-primary sm:max-w-[70%] lg:bg-bg-inset lg:dark:bg-bg-elevated">
          {image ? (
            <img src={image.url} alt="Attached image" className="mb-2 max-h-56 max-w-full rounded-lg object-contain" />
          ) : hasImageAttachment(message) && (
            <p className="mb-2 text-sm text-text-subtle sm:text-xs">Image no longer available for follow-ups</p>
          )}
          <p className="whitespace-pre-wrap wrap-anywhere leading-relaxed" style={{ fontSize: 'calc(0.9375rem * var(--chat-font-scale, 1))' }}>{textContent}</p>
          {image && onClearFollowUpImage && (
            <button type="button" aria-label="Remove image from follow-up questions" onClick={onClearFollowUpImage}
              className="min-h-11 rounded-md text-left text-sm text-text-primary underline decoration-current/40 underline-offset-2 hover:decoration-current focus-visible:outline-2 focus-visible:outline-input-focus sm:text-xs">
              Remove image from follow-up questions
            </button>
          )}
        </div>
      </div>
    );
  }

  // Assistant message - don't render if no text content yet (sources may have arrived first)
  if (!textContent && isStreaming) {
    return null;
  }

  return (
    <div className="mb-6 text-text-primary">
      <MarkdownRenderer content={textContent} isStreaming={isStreaming} />

      {/* Confidence warning - only for low quality (chunks retrieved but weak match) */}
      {!isStreaming && showConfidenceWarning && (
        <div className="callout-warning mt-4 text-base sm:text-sm flex items-start gap-2">
          <Icon name="alert-triangle" size={16} className="shrink-0 mt-0.5" />
          <span>This answer may not be fully supported by official documentation — take it with a grain of salt.</span>
        </div>
      )}

      {/* Sources - show above footer */}
      {!isStreaming && sources.length > 0 && (
        <div className="mt-2">
          <SourcesCitation sources={sources} />
        </div>
      )}

      {/* Correction issue notification */}
      {!isStreaming && correctionIssueUrl && (
        <div className="mt-4 px-3 py-2 rounded-lg bg-green-500/10 border border-green-500/20 text-sm text-text-secondary">
          <a
            href={correctionIssueUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="link-unstyled font-medium"
          >
            GitHub issue created
          </a>
          {' — thanks for helping me get smarter.'}
        </div>
      )}

      {/* Follow-up questions - show after sources */}
      {!isStreaming && followUpQuestions && followUpQuestions.length > 0 && onFollowUpSelect && (
        <FollowUpQuestions
          questions={followUpQuestions}
          onSelect={onFollowUpSelect}
        />
      )}

      {/* Footer with copy button and disclaimer - only show after streaming completes */}
      {!isStreaming && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div className="flex shrink-0 items-center gap-2">
            {textContent && (
              <>
                <CopyButton text={textContent} size="sm" variant="minimal" className="size-11 pointer-fine:sm:size-8 [&_svg]:size-4" />
                <AnswerFeedback answer={textContent} question={question} />
              </>
            )}
          </div>
          <p className="flex items-center gap-2 text-sm text-text-muted sm:text-xs">
            <Icon name="alert-circle" size={16} className="shrink-0" />
            <span>
              Always verify with{' '}
              <a
                href="https://docs.quilibrium.com"
                target="_blank"
                rel="noopener noreferrer"
                className="link-muted"
              >
                official docs
              </a>
            </span>
          </p>
        </div>
      )}
    </div>
  );
});
