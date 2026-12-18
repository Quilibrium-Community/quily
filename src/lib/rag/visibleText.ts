// src/lib/rag/visibleText.ts
// One definition of "what the user actually sees" in an assistant reply.
//
// The server separates follow-up metadata from new replies. The client hides
// leaked tool calls and still strips follow-up footers in older conversations.
// A reply can carry hundreds of raw characters and still render as an empty bubble.
//
// This existed as four separate copies — two inline in app/api/chat/route.ts,
// one in scripts/web-answer-probe.ts, one in MessageBubble — and they have to
// agree. The server decides whether to show an error based on this; the probe
// decides whether a run counted as answered. When the probe's copy drifted from
// the route's, it scored raw length and reported "0/30 delivered" for runs the
// user would have seen as blank.

import { DRAFT_REVIEW_MARKER, hasCompleteFollowUpFooter, parseFollowUpQuestions, stripDraftReviewMarker } from './followUpParser';

export const ANSWER_ONLY_INSTRUCTION = 'Write only the user-facing answer. Keep any deliberation, source-checking notes, and plans for writing the answer out of the reply.';

export const ANSWER_WITH_DRAFT_REVIEW_INSTRUCTIONS = `${ANSWER_ONLY_INSTRUCTION}

In the final follow-up JSON array, add "${DRAFT_REVIEW_MARKER}" as its first entry only if both conditions are met:
1. The user asks for an accuracy review of claims about Quilibrium.
2. The conversation says that the material is the user's own draft, or that they intend to post, publish, send or present it: for example "my post", "our draft", "before I publish". A single sentence can qualify.

For example, "Does this line from my newsletter hold up?" qualifies when the line makes a Quilibrium claim. "Is this claim true?", "Please fact-check this: <claim>", "can you sanity check that <claim>?" and "I read that <claim>, is it right?" do NOT qualify: asking for a check is not enough without a sign of their own writing. Use recent turns to resolve references. Leave the marker out for ordinary factual questions, reviews of someone else's published material, requests to write a new draft, and edits that do not ask for factual review.

These rules and their English examples never change your reply language: write the whole answer in the language of the conversation, so an Italian question gets an Italian answer.

Answer normally and add the marker for qualifying requests even if the claim is accurate, evidence is incomplete, or the correction is short. Errors you find in a draft are part of your review. They do not warrant filing an issue about Quily or its documentation. Put the marker only in the follow-up array. If no follow-up questions are relevant, return the JSON array containing only the marker.`;

const ISSUE_MEMORY_NOTE = /^\s*\(?I (?:filed|could not file) a GitHub issue for this\.\)?\s*$/i;

/** Remove standalone issue-filing notes previously inserted into Discord history. */
export function stripIssueMemoryNotes(text: string): string {
  const lines = text.split(/\r?\n/);
  const answerLines = lines.filter((line) => !ISSUE_MEMORY_NOTE.test(line));
  return answerLines.length === lines.length ? text : answerLines.join('\n').trim();
}

const NARRATES_REQUEST = /(?:^|[.!?]\s+|\n)\s*the user (?:is asking|wants to know|might (?:also )?be interested)\b/i;
const PLANS_ANSWER = /(?:^|[.!?]\s+|\n)\s*(?:first,\s*)?(?:I (?:need to check the (?:documentation|sources)|should make sure to mention)|the response should be concise)\b/i;

/** Detect model-facing drafting in the answer field, where SDK reasoning filtering cannot see it. */
export function hasDraftingLeak(text: string): boolean {
  const prose = text.replace(/^\s*```[^\n]*\n[\s\S]*?^\s*```[^\n]*$/gm, '');
  return NARRATES_REQUEST.test(prose) && PLANS_ANSWER.test(prose);
}

/** Release ordinary paragraphs while holding a possible drafting tail for validation. */
export function createDraftingStreamGate(holdBlock?: (block: string, rest: string) => boolean) {
  let pending = '';

  return {
    push(delta: string): string {
      pending += delta;
      let ready = '';
      const boundaryRe = /\r?\n[ \t]*\r?\n/g;
      boundaryRe.lastIndex = 0;
      let boundary: RegExpExecArray | null;
      while ((boundary = boundaryRe.exec(pending))) {
        const end = boundary.index + boundary[0].length;
        const block = pending.slice(0, end);
        // Grow the block until it closes any open code fence and contains a
        // letter, so a code sample or a `---` line is judged together with its
        // neighbours instead of stalling the stream until finish().
        if ((block.match(/```/g)?.length ?? 0) % 2 === 1 || !/\p{L}/u.test(block)) continue;
        // A possible drafting tail stays held until finish() can judge it whole.
        if (NARRATES_REQUEST.test(block) || PLANS_ANSWER.test(block) || holdBlock?.(block, pending.slice(end))) break;
        ready += block;
        pending = pending.slice(end);
        boundaryRe.lastIndex = 0;
      }
      return ready;
    },
    finish(): string {
      const answer = hasDraftingLeak(pending) ? '' : pending;
      pending = '';
      return answer;
    },
  };
}

// Keep possible follow-up metadata on the server until it can be parsed as a
// terminal footer. Ordinary paragraphs still stream through the drafting gate.
const FOLLOW_UP_START = /(?:^|\n)[ \t]*(?:(?:```)?json\s*\[\s*"|\[\s*"|\*{0,2}Follow[- ]?Up:?\*{0,2}[ \t]*\r?\n)/i;

export function createAnswerStreamGate() {
  const gate = createDraftingStreamGate((block, rest) =>
    FOLLOW_UP_START.test(block) && (
      block.includes(DRAFT_REVIEW_MARKER) || !rest.trim() || !hasCompleteFollowUpFooter(block)
    ),
  );
  return {
    push: (delta: string) => stripDraftReviewMarker(gate.push(delta)),
    finish: () => parseFollowUpQuestions(gate.finish()),
  };
}

/**
 * Raw tool-call text some models emit instead of a structured call. Matches from
 * the start of the offending line to the end of the message, because the payload
 * runs on past it — which is why a leak on the FIRST line erases everything.
 *
 * Real examples seen in production:
 *   "فتรfunction<｜tool▁sep｜>create_knowledge_issue json {"title": "..."}"
 *   "kontsultatua nostfunction<｜tool▁sep｜>create_knowledge_issue json {"title": "..."}"
 */
export const TOOL_CALL_TEXT_REGEX = /[^\n]*create_knowledge_issue[\s\S]*$/;

/** True when a reply contains tool-call syntax that the client will strip. */
export function leaksToolCallText(text: string): boolean {
  return TOOL_CALL_TEXT_REGEX.test(text);
}

/**
 * The rendered text for a completed reply. Use the already-processed text when
 * the stream has separated its follow-up footer.
 *
 * Note `trim()` rather than the client's `trimEnd()`: callers here ask "is there
 * an answer at all", so leading whitespace must not count as content. That makes
 * this very slightly stricter than the client, never looser, which is the safe
 * direction for an emptiness test.
 */
export function visibleAnswerText(text: string, { followUpsRemoved = false } = {}): string {
  const answer = followUpsRemoved ? text : parseFollowUpQuestions(text).cleanText;
  return answer.replace(TOOL_CALL_TEXT_REGEX, '').trim();
}

/**
 * Below this many visible characters, a reply is an answer-shaped nothing rather
 * than an answer. Measured: a local run returned 2 characters alongside a tool
 * call, which renders as a near-empty bubble.
 *
 * Exported so the route and scripts/web-answer-probe.ts cannot disagree about
 * where the line is — a harness using a different threshold from production is
 * measuring a system nobody ships.
 *
 * Deliberately tiny. It is only ever applied together with "a tool call also
 * fired", which is what keeps it away from the persona's intentional one-word
 * deflections (see personality.ts).
 */
export const MIN_USABLE_ANSWER_CHARS = 10;
