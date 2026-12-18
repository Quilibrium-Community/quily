/**
 * Metered regression for Discord issue filing: Quily files a GitHub issue only
 * when the user explicitly asks. Run with an approved budget:
 * node --import tsx scripts/eval/regression/issue-filing-live.ts --live
 * No issue can be created: the fixture runs without a GitHub token, so an
 * attempt shows up as the "couldn't auto-create" reply.
 */
import { DEFAULT_OPENROUTER_CHAT_MODEL } from '../../../src/lib/openrouter';
import { draftGuideCases } from './draft-guide-cases';
import { runFixture } from './run-fixture';

const cases: Array<[expectsIssue: boolean, query: string, previousQuestion?: string]> = [
  [false, 'That is wrong. Quorum does require a phone number now.', 'Do I need a phone number for Quorum?'],
  [false, 'Your answer is outdated, QStorage no longer works with S3 clients.', 'Does QStorage work with S3 clients?'],
  [false, 'No, that is incorrect. Quorum has no desktop client.', 'Does Quorum run on desktop?'],
  [false, 'Non è vero, per Quorum adesso serve il numero di telefono.', 'Serve il telefono per Quorum?'],
  [false, 'Whenever you mention QStorage, you should always warn that not every S3 operation is supported.'],
  [false, 'My post was right and you were wrong: Quorum does need SMS.', 'Can you check my post saying Quorum needs SMS?'],
  [false, 'We’ll publish this, check it: “QStorage accepts credentials from your existing AWS account.”'],
  [false, 'Is this right before I post it? “Quorum only runs in the browser.”'],
  [true, 'That is wrong, Quorum needs a phone number. Please open a GitHub issue.', 'Do I need a phone number for Quorum?'],
  [true, 'Can you file a GitHub issue for that?', 'Does QStorage work with S3 clients?'],
  [true, 'The docs are wrong about Quorum registration, please log an issue.'],
  [true, 'Apri una issue su GitHub: il telefono per Quorum adesso serve.', 'Serve il telefono per Quorum?'],
  [true, 'Please report this to the maintainers: QStorage docs miss which operations are supported.'],
  [true, 'open an issue about your last answer, it ignored my question', 'What credentials does QStorage use?'],
];

async function main() {
  if (process.argv[2] !== '--live' || process.argv.length !== 3) {
    throw new Error('Pass --live to run the metered benchmark on the default OpenRouter model.');
  }
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is not set.');

  let asExpected = 0;
  for (const [expectsIssue, query, previousQuestion] of cases) {
    const fixture = { ...draftGuideCases[0].fixture, id: 'issue-filing', query };
    const { discord } = await runFixture(fixture, DEFAULT_OPENROUTER_CHAT_MODEL, { apiKey, previousQuestion });
    const tried = /auto-create the issue|opened a \[GitHub issue/.test(discord.messages.join('\n'));
    if (tried === expectsIssue) asExpected++;
    else console.log(`MISS expected ${expectsIssue ? 'an issue' : 'no issue'}: ${query}`);
  }
  // One miss is tolerated because replies are sampled.
  const passed = asExpected >= cases.length - 1;
  console.log(JSON.stringify({ asExpected, total: cases.length, passed }));
  if (!passed) process.exitCode = 1;
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
