const GUIDE_URL = 'https://github.com/Quilibrium-Community/quily/blob/main/docs/custom/Writing-And-Fact-Checking-Quilibrium-Content.md';

const requestOpening = /^(?:(?:hi|hey)[,!]?\s+)?(?:(?:please|(?:can|cna|could|would) (?:you|u)|help me|i (?:want|need) to|how (?:can|do|should) i)\s+)*/i;
const writing = /^(?:(?:give|send|show) me\s+)?(?:an?\s+)?(?:writing prompt\b|(?:write|draft|compose)\s+(?:me\s+)?(?:(?:a|an|my|this|the|new|short|quilibrium|x|blog)\s+)*(?:article|post|thread|tweet)\b)/i;
const guideRequest = /^(?:(?:give|send|show) me\s+|(?:where can i find|what is|link to)\s+)?(?:the\s+)?(?:quily(?:'s)?\s+)?(?:writing and fact[ -]?checking guide|writing guide|fact[ -]?checking guide)\b/i;
const ownDraft = /\b(?:my|our)\s+(?:(?:draft|upcoming|quilibrium)\s+)*(?:article|post|thread|tweet|newsletter|draft)\b|\bbefore (?:i|we) (?:post|publish|share)\b|\b(?:il mio|la mia|il nostro|la nostra)\s+(?:articolo|post|tweet|bozza|newsletter)\b|\bprima di (?:pubblicar|condivider)\w*/i;
const accuracyRequest = /\bfact[ -]?check\b|\b(?:check|review|verify|audit)\b[^.!?\n]*\b(?:facts?|accuracy|claims?)\b|\b(?:controll[ai]|verific[ai])\b[^.!?\n]*\b(?:fatti|affermazioni)\b/i;
const correctnessQuestion = /\b(?:accurate|correct|true|corrett[oa]|accurat[oa]|ver[oa])\s*\?/i;
const wordingOnly = /\b(?:grammar|spelling|wording|punctuation|grammatica|ortografia|punteggiatura)\b/i;

/** Give an exact link independently of which passages the answer model sees. */
export function getWritingGuideSuggestion(query: string, draftReview = false): string | undefined {
  const request = query.trim().replace(requestOpening, '');
  if (guideRequest.test(request)) {
    return `[Open the Quily writing and fact-checking guide](${GUIDE_URL}) for both copy-paste prompts, including their style fields.`;
  }
  if (draftReview) {
    return `For a deeper review, use the [Quily fact-checking prompt](${GUIDE_URL}#fact-check-a-draft) to check your draft against the docs.`;
  }
  if (writing.test(request)) {
    return `For a draft grounded in the repo, give a capable AI agent the [Quily writing prompt](${GUIDE_URL}#write-from-scratch). It asks the agent to read the docs directly and link to the sources behind key claims.`;
  }
}

/** Verified status lookups bypass generation and have no model metadata. */
export function getVerifiedReplyGuide(query: string): string | undefined {
  const request = query.trim().split(/\r?\n\s*\r?\n/, 1)[0];
  const checksFacts = accuracyRequest.test(request) || (correctnessQuestion.test(request) && !wordingOnly.test(request));
  return getWritingGuideSuggestion(query, ownDraft.test(request) && checksFacts);
}
