import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evidence } from './fixtures';
import { runFixture } from './run-fixture';
import { getSourceCitationIndex } from '../../../src/lib/rag/utils';
import { createStatusResolver } from '../../../src/lib/status/resolve';

const model = 'fixture/model';
const oldAnswer = 'The community build v2.1.0.99 is official and multi-shard operation is still pending.';
const observedAt = new Date().toISOString();
const day = observedAt.slice(0, 10);
const dataRoot = 'https://raw.githubusercontent.com/Quilibrium-Community/quily/main/docs/status/';
const fixture = { ...evidence.high, id: 'verified-status', documents: [
  { ...evidence.high.documents[0], content: oldAnswer },
] };

function runStatus(query: string, records: Record<string, unknown>, previousQuestion?: string) {
  return runFixture({ ...fixture, query }, model, {
    answer: oldAnswer,
    previousQuestion,
    deterministic: true,
    statusFetch(url) {
      if (!url.href.startsWith(dataRoot)) return;
      const name = url.href.slice(dataRoot.length);
      return name in records ? Response.json(records[name]) : new Response(null, { status: 503 });
    },
  });
}

test('web and Discord render the published version, its source, and its observation date', async () => {
  const result = await runStatus('Which version of the Quilibrium node is officially published?', {
    'node-release.json': { observedAt, version: '2.1.0.52' },
  });
  for (const text of [result.web.text, result.discord.text]) {
    assert.match(text, /2\.1\.0\.52/);
    assert.match(text, new RegExp(day));
    assert.doesNotMatch(text, /2\.1\.0\.99/);
  }
  assert.equal(result.web.sources[0]?.url, 'https://releases.quilibrium.com/release');
  assert.equal(getSourceCitationIndex(result.web.sources[0]?.sourceId ?? ''), 1);
  assert.ok(result.discord.messages.some(text => text.includes('https://releases.quilibrium.com/release')));
});

test('verified status adds the draft guide only when the user asks to check their own draft', async () => {
  const records = { 'node-release.json': { observedAt, version: '2.1.0.52' } };
  const guide = '#fact-check-a-draft';
  const draft = await runStatus('Can you fact-check my tweet? The current Quilibrium node release is 2.1.0.99.', records);
  const italian = await runStatus('È corretto? Prima di pubblicarlo, rivedi il mio tweet: the current Quilibrium node release is 2.1.0.99.', records);
  const plain = await runStatus('Fact-check this: Is 2.1.0.99 the current Quilibrium node release?', records);
  const grammar = await runStatus('Is the grammar in my tweet correct? The current Quilibrium node release is 2.1.0.99.', records);
  for (const positive of [draft.web.text, draft.discord.text, italian.web.text, italian.discord.text]) {
    assert.match(positive, /2\.1\.0\.52/);
    assert.ok(positive.indexOf(guide) > positive.indexOf('2.1.0.52'));
  }
  for (const negative of [plain.web.text, plain.discord.text, grammar.web.text, grammar.discord.text]) {
    assert.match(negative, /2\.1\.0\.52/);
    assert.ok(!negative.includes(guide));
  }
});

test('web and Discord answer the original rollout question without repeating the old roadmap', async () => {
  const result = await runStatus('when Quilgonna be fully decentralized?', {
    'capabilities.json': { shardOut: { state: 'complete', effectiveDate: '2026-10', observedAt,
      source: 'https://github.com/Quilibrium-Community/quily/blob/main/docs/custom/Mainnet-Status-What-Is-Live.md' } },
  });
  for (const text of [result.web.text, result.discord.text]) {
    assert.match(text, /shard-out.*October 2026/i);
    assert.match(text, /third-party app deployment.*unconfirmed/i);
    assert.doesNotMatch(text, /multi-shard operation is still pending/);
  }
});

test('the original general update question uses dated numbers and availability instead of the old roadmap', async () => {
  const result = await runStatus('how are things going with Q', {
    'network.json': { observedAt, totalShards: 201, peers: 123, totalWorkers: 3333,
      healthy: 198, warning: 2, haltRisk: 1, unassigned: 0 },
  });
  for (const text of [result.web.text, result.discord.text]) {
    assert.match(text, /201 shards.*123 peers/);
    assert.ok(text.includes(day));
    assert.match(text, /shard-out.*October 2026/i);
    assert.match(text, /third-party app deployment.*unconfirmed/is);
    assert.doesNotMatch(text, /deployment workflow/i);
  }
});

test('a later release reaches both channels and an older or failed refresh cannot replace it', async () => {
  // The earlier release has already been observed by both real handlers.
  const latest = new Date().toISOString();
  const query = 'What is the latest official Quilibrium node release?';
  const updated = await runStatus(query, {
    'node-release.json': { observedAt: latest, version: '2.1.0.53' },
  });
  for (const text of [updated.web.text, updated.discord.text]) assert.match(text, /2\.1\.0\.53/);

  for (const records of [{}, { 'node-release.json': { observedAt, version: '2.1.0.52' } },
    { 'node-release.json': { observedAt: latest, version: 'unverified' } }]) {
    const result = await runStatus(query, records);
    for (const text of [result.web.text, result.discord.text]) {
      assert.match(text, /2\.1\.0\.53/);
      assert.ok(text.includes(latest.slice(0, 10)));
      assert.match(text, /current version is unconfirmed/);
    }
  }
});

test('a release check from the previous evening stays confirmed; a check older than 36 hours does not', async () => {
  // GitHub runs the 06:00 UTC sync many hours late, so at noon the newest check is often from
  // the previous evening. That must not read as "unconfirmed" (2026-12-15).
  const noon = Date.parse('2027-02-15T12:00:00Z');
  const answerFor = async (observedAt: string) => {
    const resolve = createStatusResolver({
      now: () => noon,
      fetchStatus: async (url) => String(url).endsWith('node-release.json')
        ? Response.json({ observedAt, version: '2.1.0.53' }) : new Response(null, { status: 503 }),
    });
    return (await resolve('What is the latest official Quilibrium node release?'))?.text ?? '';
  };
  const lastEvening = await answerFor('2027-02-14T23:53:00Z');
  assert.match(lastEvening, /2\.1\.0\.53/);
  assert.doesNotMatch(lastEvening, /unconfirmed/);
  assert.match(await answerFor('2027-02-13T20:00:00Z'), /current version is unconfirmed/);
});

test('Explorer refresh changes the answer while a failed check preserves and qualifies the earlier figure', async () => {
  const query = 'How many shards have enough provers right now?';
  const snapshot = { observedAt, totalShards: 201, peers: 123, totalWorkers: 3333,
    healthy: 198, warning: 2, haltRisk: 1, unassigned: 0 };
  const initial = await runStatus(query, { 'network.json': snapshot });
  for (const text of [initial.web.text, initial.discord.text]) assert.match(text, /201 shards.*198 were healthy/);
  const updated = await runStatus(query, { 'network.json': {
    ...snapshot, observedAt: new Date().toISOString(), totalShards: 202, healthy: 199,
  } });
  for (const text of [updated.web.text, updated.discord.text]) assert.match(text, /202 shards.*199 were healthy/);
  const failed = await runStatus(query, {});
  for (const text of [failed.web.text, failed.discord.text]) {
    assert.match(text, /202 shards/);
    assert.match(text, /Current figures are unconfirmed/);
  }
});

test('availability advances separately from the durable shard-out milestone', async () => {
  const query = 'Can I deploy an app to mainnet today? What is required?';
  const initial = await runStatus(query, {
    'capabilities.json': { deployment: { observedAt, state: 'unavailable',
      source: 'https://discord.com/channels/1212446221395042335/1212447064861184060/333' } },
  });
  for (const text of [initial.web.text, initial.discord.text]) {
    assert.match(text, /unavailable to the public/);
    assert.match(text, /deployment guide/);
  }
  const updated = await runStatus(query, {
    'capabilities.json': { deployment: { observedAt: new Date().toISOString(), state: 'public',
      source: 'https://discord.com/channels/1212446221395042335/1212447064861184060/444' } },
  });
  for (const text of [updated.web.text, updated.discord.text]) assert.match(text, /publicly available/);
});

test('a historical question and a technical design question still use their source passages', async () => {
  for (const [query, answer] of [
    ['What did the original shard-out roadmap say?', 'The roadmap discussed a rollout in multiple phases [1].'],
    ['How does the Quilibrium bridge verify an Ethereum transfer?', 'The design verifies the Ethereum event before processing a transfer [1].'],
    ['How many peers were there at launch?', 'The launch count was reported in the recording [1].'],
    ['How many shards are in a hypergraph?', 'The design describes how data is partitioned [1].'],
    ['How does the Quilibrium bridge use Ethereum proofs?', 'The design verifies the Ethereum event before processing a transfer [1].'],
    ['Can I use QStorage with the AWS CLI?', 'The documentation describes configuring the S3-compatible endpoint [1].'],
    ['What is the latest official node release for Ethereum?', 'Ethereum has several clients with separate versions.'],
    ['How many peers does an Ethereum node have?', 'It depends on the client and configuration.'],
    ['How many shards does a validator need to follow?', 'The technical docs describe shard assignments.'],
    ['Does Quilibrium use MPC for application deployment?', 'The application guide describes compiling to garbled circuits [1].'],
    ['Was app deployment available when mainnet launched?', 'The recording describes the original rollout sequence [1].'],
    // Cryptographic primitives are documented from the monorepo source; these were refused (2026-12-15).
    ['Does Q still use elliptic curve cryptography? What about PICNIC?', 'Since v2.1.0.25 the protocol is post-quantum [1].'],
    ['Does Quilibrium use post-quantum cryptography?', 'Since v2.1.0.25 the protocol is post-quantum [1].'],
    ['Does Q still use KZG for storage proofs?', 'Storage proofs moved to hash-based STARK proofs at epoch 1314 [1].'],
    // Design questions about a feature are documented; only "is it used/live now" needs verified status.
    ['Is the Quilibrium protocol open source?', 'The protocol is published under the AGPL [1].'],
    ['Does Q use encryption for storage?', 'QStorage data is encrypted [1].'],
  ]) {
    const response = await runFixture({ ...fixture, query }, model, { answer });
    assert.equal(response.web.text, answer);
    assert.equal(response.discord.text, answer);
  }
});

test('ordinary phrasings cannot present unverified current mainnet state from the archive', async () => {
  for (const [query, expected] of [
    ['Can I bridge QUIL to Ethereum?', /bridge.*unconfirmed/is],
    ['Is there still only one shard?', /shard-out.*October 2026/i],
    ['Is the mainnet running multiple shards?', /shard-out.*October 2026/i],
    ['Is MegaRPC ready?', /MegaRPC.*current availability is unconfirmed/is],
    ['Can I deploy a smart contract on Quilibrium?', /third-party app deployment.*unconfirmed/is],
    ['Can I launch a dApp on Quilibrium?', /third-party app deployment.*unconfirmed/is],
    ['Is the bridge open on testnet?', /testnet.*unconfirmed/i],
  ] as const) {
    const response = await runStatus(query, {});
    for (const text of [response.web.text, response.discord.text]) {
      assert.match(text, expected);
      assert.doesNotMatch(text, /2\.1\.0\.99/);
    }
  }
});

test('a status question with no verified record gets the documented answer, not a refusal', async () => {
  // Until 2026-12-15 these got only "I can't confirm that current status from verified
  // evidence", without the docs, while mainnet was live and rewards were being paid.
  const answer = 'Mainnet is live across multiple shards and rewards are being issued [1].';
  for (const query of [
    'Is mainnet live?',
    'Are rewards live?',
    'Can I send QUIL natively?',
    'Is recursive STARK consensus used on Quilibrium?',
    'Is the onion routing feature running on Q?',
    'Does Q still use elliptic curve cryptography?',
  ]) {
    const response = await runFixture({ ...evidence.high, query }, model, { answer });
    assert.equal(response.web.text, answer);
    assert.equal(response.discord.text, answer);
  }
});

test('workload portability follow-ups reach the documented answer path', async () => {
  const previousQuestion = 'Can you explain FFX serverless functions and Relational SQL on Q Console?';
  const answer = 'Portability depends on the runtimes, SQL features, and services each workload needs [1].';
  for (const query of [
    'so anything currently deployed on say vercel, supabase, neon.... will be able to live on Q?',
    'Would apps currently deployed on another cloud run on Quilibrium?',
  ]) {
    const response = await runFixture({ ...evidence.high, query }, model, { answer, previousQuestion });
    assert.equal(response.web.text, answer);
    assert.equal(response.discord.text, answer);
  }

  const today = await runFixture({ ...evidence.high, query: 'Will apps currently hosted on another cloud be able to live on Q today?' }, model, { answer });
  assert.equal(today.web.text, answer);
  assert.equal(today.discord.text, answer);
});

test('a numeric Quilibrium version uses the official manifest, while product releases use their own evidence', async () => {
  const records = { 'node-release.json': { observedAt: new Date().toISOString(), version: '2.1.0.53' } };
  const current = await runStatus('Is Quilibrium 2.1.0.26.1 official?', records);
  for (const text of [current.web.text, current.discord.text]) assert.match(text, /listed \*\*v2\.1\.0\.53\*\*/);

  // A product release has no verified record, so it gets the documented answer; it must
  // never borrow the node manifest's version number.
  const productAnswer = 'QStorage releases are announced in the Q Console changelog [1].';
  const product = await runFixture({ ...evidence.high, query: 'What is the latest official QStorage release?' }, model, { answer: productAnswer });
  for (const text of [product.web.text, product.discord.text]) {
    assert.equal(text, productAnswer);
    assert.doesNotMatch(text, /2\.1\.0\.53/);
  }
});

test('a mixed bridge question covers the design and qualifies current availability', async () => {
  const response = await runStatus('How does the Quilibrium bridge verify an Ethereum transfer, and is it open?', {});
  for (const text of [response.web.text, response.discord.text]) {
    assert.match(text, /Ethereum.*mint and burn events/i);
    assert.match(text, /current availability is unconfirmed/i);
  }
});

test('a follow-up about availability resolves the previous technical topic on both surfaces', async () => {
  const response = await runStatus('Is it open?', {}, 'How does the Quilibrium bridge verify an Ethereum transfer?');
  for (const text of [response.web.text, response.discord.text]) {
    assert.match(text, /bridge.*current availability is unconfirmed/is);
  }
});

test('a check older than 36 hours makes unchanged reachable data stale and a cold start keeps a dated fallback', async () => {
  const previous = { observedAt: '2027-01-03T06:24:00.000Z', version: '2.1.0.53' };
  let time = Date.parse('2027-01-04T06:40:00Z');
  const check = createStatusResolver({ fetchStatus: async () => Response.json(previous), now: () => time });
  const query = 'What is the latest official Quilibrium node release?';

  assert.doesNotMatch((await check(query))!.text, /unconfirmed/);
  // A day-old check is still confirmed: GitHub runs the scheduled sync hours late.
  time = Date.parse('2027-01-04T07:01:00Z');
  assert.doesNotMatch((await check(query))!.text, /unconfirmed/);
  time = Date.parse('2027-01-04T18:25:00Z');
  assert.match((await check(query))!.text, /2\.1\.0\.53.*2027-01-03.*unconfirmed/);

  const coldStart = createStatusResolver({ fetchStatus: async () => new Response(null, { status: 503 }), now: () => time });
  assert.match((await coldStart(query))!.text, /version|listed/i);
  assert.match((await coldStart(query))!.text, /\d{4}-\d{2}-\d{2}.*unconfirmed/);
});

test('the stats shortcuts fall back to the same dated snapshot when live Explorer requests fail', async () => {
  const response = await runFixture({ ...fixture, query: 'stats' }, model, {
    answer: oldAnswer,
    deterministic: true,
    statusFetch(url) {
      if (url.hostname === 'explorer-api.quilibrium.com') return new Response(null, { status: 503 });
      if (url.href === dataRoot + 'network.json') return Response.json({
        observedAt: new Date().toISOString(), totalShards: 212, peers: 123, totalWorkers: 3300,
        healthy: 209, warning: 2, haltRisk: 1, unassigned: 0,
      });
    },
  });
  for (const text of [response.web.text, response.discord.messages.join('\n')]) {
    assert.match(text, /live Explorer check failed/);
    assert.match(text, /212 shards.*123 peers/);
  }
});
