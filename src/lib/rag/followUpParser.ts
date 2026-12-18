import { z } from 'zod';

export const DRAFT_REVIEW_MARKER = '__QUILY_FACT_CHECK_DRAFT__';

/**
 * Zod schema for validating follow-up questions
 * - Array of 1-5 strings
 * - Each string 1-200 characters
 */
const FollowUpSchema = z.array(z.string().min(1).max(200)).min(1).max(5);

/**
 * Result of parsing follow-up questions from LLM response
 */
export interface FollowUpParseResult {
  /** Response text with follow-up block removed */
  cleanText: string;
  /** Extracted follow-up questions, or null if none found/valid */
  questions: string[] | null;
  /** The model identified a request to fact-check a draft for publication. */
  draftReview: boolean;
}

/**
 * Regex to match JSON code fence at end of response
 * Matches: ```json\n["q1", "q2"]\n```
 * Non-greedy, looks for array content
 */
const JSON_CODE_FENCE_REGEX = /(?:^|\n)[ \t]*```json\s*(\[(?:(?!```)[\s\S])*?\])\s*(?:`{1,3}\s*)?$/i;

/**
 * Fallback regex for when the LLM omits code fences.
 * Matches: json\n["q1", "q2"] or just a bare JSON array at end of response.
 */
const BARE_JSON_REGEX = /(?:^|\n)\s*(?:json\s*\n\s*)?(\[\s*"(?:[^"\\]|\\[\s\S])*"(?:[^"\[\]]|"(?:[^"\\]|\\[\s\S])*")*\])\s*$/i;

/**
 * Catch "Follow-Up:" / "Follow Up:" markdown sections the LLM sometimes produces
 * instead of a JSON code fence. Matches the header and everything after it.
 * Examples:
 *   Follow-Up:\n• ["Q1", "Q2"]
 *   **Follow-Up:**\n- Q1\n- Q2
 *   Follow Up:\n1. Q1\n2. Q2
 */
const FOLLOWUP_SECTION_REGEX = /\n*\s*\*{0,2}Follow[- ]?Up:?\*{0,2}\s*\n[\s\S]*$/i;

/** Strip the reserved marker even when a model echoes it as prose. */
export function stripDraftReviewMarker(text: string): string {
  return text.replaceAll(DRAFT_REVIEW_MARKER, '');
}

// A truncated footer may have an incomplete marker and no closing bracket.
const TRUNCATED_DRAFT_FOOTER = /(?:^|\n)\s*(?:(?:```)?json\s*)?\[\s*"__QUILY_[\s\S]*$/i;
const PARTIAL_FIRST_ENTRY = /(?:^|\n)\s*(?:(?:```)?json\s*)?\[\s*"([^"\r\n]*)$/i;
const PARTIAL_FENCED_ARRAY = /(?:^|\n)[ \t]*```json[ \t]*\r?\n\s*\[\s*(?:"(?:(?!```)[\s\S])*)?$/i;

function matchFollowUpArray(text: string): RegExpMatchArray | null {
  return text.match(JSON_CODE_FENCE_REGEX) || text.match(BARE_JSON_REGEX);
}

export function hasCompleteFollowUpFooter(text: string): boolean {
  return matchFollowUpArray(text) !== null || FOLLOWUP_SECTION_REGEX.test(text);
}

/**
 * Parse follow-up questions from LLM response.
 *
 * Extracts JSON array from markdown code fence at end of response,
 * validates with Zod schema, and returns cleaned text + questions.
 *
 * @param text - Raw LLM response text
 * @returns Object with cleanText (block removed) and questions (validated array or null)
 *
 * @example
 * const result = parseFollowUpQuestions(`
 *   Here's the answer...
 *
 *   \`\`\`json
 *   ["What is X?", "How does Y work?"]
 *   \`\`\`
 * `);
 * // result.cleanText = "Here's the answer..."
 * // result.questions = ["What is X?", "How does Y work?"]
 */
export function parseFollowUpQuestions(text: string): FollowUpParseResult {
  // Try fenced format first, then fall back to bare JSON array
  const match = matchFollowUpArray(text);

  if (!match) {
    // Last resort: strip "Follow-Up:" markdown sections entirely.
    // These don't contain parseable JSON, so we just remove the block.
    const body = text.replace(FOLLOWUP_SECTION_REGEX, '')
      .replace(TRUNCATED_DRAFT_FOOTER, '')
      .replace(PARTIAL_FENCED_ARRAY, '');
    const partialEntry = body.match(PARTIAL_FIRST_ENTRY);
    const cleanText = partialEntry && DRAFT_REVIEW_MARKER.startsWith(partialEntry[1])
      ? body.slice(0, partialEntry.index)
      : body;
    return { cleanText: stripDraftReviewMarker(cleanText), questions: null, draftReview: false };
  }

  const jsonString = match[1];
  const cleanText = stripDraftReviewMarker(text.replace(match[0], '')).trimEnd();

  try {
    const parsed: unknown = JSON.parse(jsonString);
    const draftReview = Array.isArray(parsed) && parsed[0] === DRAFT_REVIEW_MARKER;
    const entries = Array.isArray(parsed)
      ? parsed.filter((q: unknown) => typeof q !== 'string' || !q.includes(DRAFT_REVIEW_MARKER))
      : parsed;
    if (Array.isArray(entries) && entries.length === 0) {
      return { cleanText, questions: null, draftReview };
    }
    const validated = FollowUpSchema.safeParse(entries);

    if (!validated.success) {
      // Log validation failure for monitoring
      console.warn('[FollowUpParser] Validation failed:', validated.error.message);
      return { cleanText, questions: null, draftReview };
    }

    // Additional sanitization: strip any HTML-like characters for XSS protection
    const sanitized = validated.data
      .map((q) => q.replace(/[<>]/g, '').trim())
      .filter(Boolean);

    return {
      cleanText,
      questions: sanitized.length > 0 ? sanitized : null,
      draftReview,
    };
  } catch (error) {
    // JSON parse failed - log and return null questions
    console.warn('[FollowUpParser] JSON parse failed:', error instanceof Error ? error.message : 'Unknown error');
    return { cleanText, questions: null, draftReview: false };
  }
}
