import { tool, zodSchema } from 'ai';
import { z } from 'zod';

/**
 * Tools available to the RAG LLM during response generation.
 * These are NOT auto-executed — the caller inspects toolCalls and acts on them.
 *
 * service.ts skips its empty-reply retry when ANY tool call is present, while
 * the Discord handler's "Thanks for the correction!" branch keys on this one
 * tool by name. Both hold together only while this is the sole tool; adding a
 * second one means revisiting both sites.
 */
export const ragTools = {
  create_knowledge_issue: tool({
    description:
      'Open a GitHub issue so maintainers can fix or extend the knowledge base. ' +
      'Call ONLY when the user explicitly asks to open, file, log or report an issue, in any language. ' +
      'A correction, a disagreement, a draft to check or a question is not such a request. ' +
      'Never call this tool to demonstrate or test it. ' +
      // On Discord a tool-only turn is not an error (mention.ts covers it),
      // but the user should still get an answer.
      'ALWAYS write your answer to the user as well.',
    inputSchema: zodSchema(
      z.object({
        title: z
          .string()
          .describe('Short issue title. For knowledge: "Node version outdated: should be v2.1.0.22". For behavior: "Bot disclaims URLs that aren\'t in the message".'),
        correction: z
          .string()
          .describe('For "knowledge": what is wrong and the correct Quilibrium info, OR the knowledge gap the user wants covered. If the user has not supplied the value yet, write a placeholder like "User reports the above is wrong / should be covered; details to follow — needs maintainer research." Never leave empty. For "behavior": describe the misbehavior, the exact user message that triggered it, and what the bot should have done instead.'),
        kind: z
          .enum(['knowledge', 'behavior'])
          .optional()
          .describe('Type of issue. Default "knowledge" — for factual corrections AND forward-looking knowledge gaps about Quilibrium topics. Use "behavior" only for a reproducible bot misbehavior with a concrete example.'),
      }),
    ),
    // No execute function — handled manually in the Discord mention handler
  }),
};
