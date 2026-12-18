const GUIDE_URL = 'https://github.com/Quilibrium-Community/quily/blob/main/docs/custom/Writing-And-Fact-Checking-Quilibrium-Content.md';

const requestOpening = /^(?:(?:hi|hey)[,!]?\s+)?(?:(?:please|(?:can|could|would) you|help me|i (?:want|need) to|how (?:can|do|should) i)\s+)*/i;
const factCheck = /^fact[ -]?check\b|^(?:check|verify|review)\s+(?:(?:the\s+)?(?:facts|accuracy)\s+(?:in|of)\s+)?(?:this|my|a|the|an)\s+(?:(?:short|draft|quilibrium)\s+)*(?:article|post|thread|tweet|draft|claim)\b/i;
const writing = /^(?:(?:give|send|show) me\s+)?(?:an?\s+)?(?:writing prompt\b|(?:write|draft|compose)\s+(?:me\s+)?(?:(?:a|an|my|this|the|new|short|quilibrium|x|blog)\s+)*(?:article|post|thread|tweet)\b)/i;
const guideRequest = /^(?:(?:give|send|show) me\s+|(?:where can i find|what is|link to)\s+)?(?:the\s+)?(?:quily(?:'s)?\s+)?(?:writing and fact[ -]?checking guide|writing guide|fact[ -]?checking guide)\b/i;

/** Give an exact link independently of which passages the answer model sees. */
export function getWritingGuideSuggestion(query: string): string | undefined {
  const request = query.trim().replace(requestOpening, '');
  if (guideRequest.test(request)) {
    return `[Open the Quily writing and fact-checking guide](${GUIDE_URL}) for both copy-paste prompts, including their style fields.`;
  }
  if (factCheck.test(request)) {
    return `For a deeper fact-check, give a capable AI agent the [Quily fact-checking prompt](${GUIDE_URL}#fact-check-a-draft). It asks the agent to read the repo files directly and link to the evidence behind each correction.`;
  }
  if (writing.test(request)) {
    return `For a draft grounded in the repo, give a capable AI agent the [Quily writing prompt](${GUIDE_URL}#write-from-scratch). It asks the agent to read the docs directly and link to the sources behind key claims.`;
  }
}
