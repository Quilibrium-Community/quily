/**
 * Metered regression for draft-guide suggestions. Run with an approved budget:
 * node --import tsx scripts/eval/regression/draft-guide-live.ts --live
 * Uses both production chat entry points, synthetic conversations and fixed
 * evidence. It does not write to the retrieval index or deploy anything.
 */
import { DEFAULT_OPENROUTER_CHAT_MODEL } from '../../../src/lib/openrouter';
import { DRAFT_REVIEW_MARKER } from '../../../src/lib/rag/followUpParser';
import { draftGuideCases } from './draft-guide-cases';
import { runFixture } from './run-fixture';

const link = 'https://github.com/Quilibrium-Community/quily/blob/main/docs/custom/Writing-And-Fact-Checking-Quilibrium-Content.md#fact-check-a-draft';

async function main() {
  if (process.argv[2] !== '--live' || process.argv.length !== 3) {
    throw new Error('Pass --live to run the metered benchmark on the default OpenRouter model.');
  }
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is not set.');

  const model = DEFAULT_OPENROUTER_CHAT_MODEL;
  const scores = {
    web: { correctSuggestions: 0, unwantedSuggestions: 0 },
    discord: { correctSuggestions: 0, unwantedSuggestions: 0 },
  };
  const positiveCount = draftGuideCases.filter(row => row.expectsGuide).length;
  const negativeCount = draftGuideCases.length - positiveCount;
  let deliveryFailures = 0;
  let reportedCost = 0;
  let reportedCalls = 0;
  let totalCalls = 0;

  for (const { fixture, previousQuestion, expectsGuide } of draftGuideCases) {
    try {
      const { web, discord, webGenerations, discordGenerations } = await runFixture(fixture, model, { apiKey, previousQuestion });
      for (const call of [...webGenerations, ...discordGenerations]) {
        totalCalls++;
        if (typeof call.cost === 'number') {
          reportedCalls++;
          reportedCost += call.cost;
        }
      }
      const delivered = { web: web.text, discord: discord.messages.join('\n') };
      for (const surface of ['web', 'discord'] as const) {
        const text = delivered[surface];
        const answer = surface === 'web' ? web.text : discord.text;
        const suggested = text.includes(link);
        const guideStart = answer.indexOf('For a deeper review, use the ');
        const appended = guideStart > 0 && answer.slice(0, guideStart).trim() && answer.slice(guideStart).includes(link);
        const visible = Boolean(text.trim() && answer.trim());
        const wrongLink = !suggested && text.includes('#fact-check-a-draft');
        const leaked = text.includes(DRAFT_REVIEW_MARKER) || (surface === 'web' && web.followUpQuestions.some(q => q.includes(DRAFT_REVIEW_MARKER)));
        if (!visible || leaked || wrongLink || (suggested && !appended) || (surface === 'web' && web.error)) {
          deliveryFailures++;
          console.log(`FAIL ${fixture.id} ${surface}: missing answer, invalid guide placement/link, leaked metadata, or stream error`);
        } else if (suggested && expectsGuide) {
          scores[surface].correctSuggestions++;
        } else if (!expectsGuide && suggested) {
          scores[surface].unwantedSuggestions++;
        }
        if (suggested !== expectsGuide) console.log(`MISS ${fixture.id} ${surface}: ${fixture.query}`);
      }
    } catch (error) {
      deliveryFailures++;
      console.error(`FAIL ${fixture.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const passed = deliveryFailures === 0 && Object.values(scores).every(score =>
    score.correctSuggestions >= Math.ceil(positiveCount * 0.85) && score.unwantedSuggestions <= 1
  );
  console.log(JSON.stringify({ model, positiveCount, negativeCount, scores, deliveryFailures, reportedCost, reportedCalls, totalCalls, passed }, null, 2));
  if (!passed) process.exitCode = 1;
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
