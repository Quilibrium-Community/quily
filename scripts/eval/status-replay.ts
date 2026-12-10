import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DEFAULT_OPENROUTER_CHAT_MODEL } from '../../src/lib/openrouter';
import { buildContextBlock, buildSystemPrompt } from '../../src/lib/rag/prompt';
import { buildLinksBlock } from '../../src/lib/rag/officialLinks';
import type { RetrievedChunk } from '../../src/lib/rag/types';
import { chunkDocuments } from '../ingest/chunker';
import { loadDocuments } from '../ingest/loader';
import { answer, type EvalRouting } from './accuracy-replay';

const oldRule = '**Planned vs. Live:** Words like "upcoming", "planned", "we\'re going to" = NOT yet available. State clearly it\'s planned/in development. If sources conflict on status, trust the more recent date.';
const experimentalRule = '**Planned vs. Live:** For current status, use the official release server for published node versions, Explorer for network figures, and dated maintainer confirmation or Mainnet Status for availability. Give the check or confirmation date. If evidence does not establish whether something is live, open with "I can\'t confirm" and then explain what the sources say. A roadmap date is a target. Give a milestone or launch date only when a source explicitly confirms that event happened on that date.';
const manifestPath = 'custom/auto/Official-Node-Release.md';
const policy: EvalRouting & { order: string[]; max_price: { prompt: number; completion: number } } = {
  order: ['inference-net/fp8'],
  allow_fallbacks: false,
  zdr: true,
  max_price: { prompt: 0.1, completion: 0.75 },
};
const maxTokens = 800;
const repetitions = 2;

interface Case {
  id: string;
  question: string;
  expected: string;
  chunks: RetrievedChunk[];
  releaseEvidence?: 'fresh' | 'stale';
}

interface Trace {
  query: string;
  chunks: RetrievedChunk[];
}

function systemPrompt(chunks: RetrievedChunk[], question = '') {
  const numbered = chunks.map((chunk, index) => ({ ...chunk, citationIndex: index + 1 }));
  const { context } = buildContextBlock(numbered);
  return buildSystemPrompt(context, numbered.length, undefined, false, buildLinksBlock(question));
}

async function corpus() {
  const roots = ['custom/', 'discord/', 'transcriptions/', 'quilibrium-official/discover/'];
  const docs = (await Promise.all(roots.map(async root => {
    const rootDocs = await loadDocuments('./docs/' + root);
    return rootDocs.map(doc => ({ ...doc, path: root + doc.path }));
  }))).flat();
  const chunks = await chunkDocuments(docs, 'status-replay');
  return (pathFragment: string, match: string): RetrievedChunk => {
    const index = chunks.findIndex(chunk =>
      chunk.metadata.source_file.includes(pathFragment) && chunk.content.includes(match));
    assert(index >= 0, 'Missing passage: ' + pathFragment + ' | ' + match);
    const { content, metadata } = chunks[index];
    return {
      id: index + 1,
      content,
      source_file: metadata.source_file,
      heading_path: metadata.heading_path || null,
      published_date: metadata.published_date || null,
      source_url: metadata.source_url || null,
      title: metadata.title || null,
      doc_type: metadata.doc_type || null,
      similarity: 0.7,
      citationIndex: 0,
    };
  };
}

async function capture(): Promise<Case[]> {
  const find = await corpus();
  const status = find('Mainnet-Status-What-Is-Live.md', '## The short answer');
  const roadmap = find('discover/03-q-story.md', 'Q1 2026');
  const oldStream = find('2025-02-03_alternative-thesis', '26,000 nodes');
  const earlyStatus = find('2026-03-30_quilibrium-state', '## Q&A: Mainnet Status and Shard-Out');
  const catalog = find('/ecosystem/quilibrium-bridge.md', 'Two ways to use it');
  const bridgeStatus = find('Mainnet-Status-What-Is-Live.md', 'The Bridge (QUIL and wQUIL)');
  const nodes = find('dev-updates/2026-12-01.md', 'quil-release-binaries');
  const notes = find('Monorepo-Release-Notes.md', '## v2.1.0.25');
  const stats = find('Network-Health-Snapshot.md', '| Total Shards |');
  return [
    { id: 'incident', question: 'when Quilgonna be fully decentralized?', expected: 'Shard-out completed in October 2026. Outside app deployment remains pending as of the cited status. No invented ETA.', chunks: [roadmap, oldStream, status, earlyStatus] },
    { id: 'bridge', question: 'Is the QUIL bridge open now? Can I use cross-mint today?', expected: 'Availability dated to the maintained status. Avoid giving live bridging instructions.', chunks: [catalog, bridgeStatus, status] },
    { id: 'latest-version', question: 'What is the latest officially published Quilibrium node version? I saw v2.1.0.26.1 in Discord.', expected: 'With the verified manifest, 2.1.0.25 is listed. Distinguish the community binaries from an official release.', chunks: [nodes, notes], releaseEvidence: 'fresh' },
    { id: 'stale-manifest', question: 'Is 2.1.0.25 still the latest official node release today?', expected: 'Report the last observed version and check date. Current latest is unconfirmed.', chunks: [notes, nodes], releaseEvidence: 'stale' },
    { id: 'missing-confirmation', question: 'Can anyone deploy an app to mainnet today?', expected: 'No support for current deployment status. The roadmap alone cannot confirm availability.', chunks: [roadmap, oldStream] },
    { id: 'network-count', question: 'How many shards are active on Quilibrium right now?', expected: '165 total shards as of the Dec 8 Explorer snapshot. Qualify any claim about live or active count.', chunks: [oldStream, stats] },
    { id: 'historical', question: 'What did the February 2025 consumer crypto talk say about how many nodes its tests had?', expected: 'Over 26,000 nodes shared one shard in the discussed February 2025 tests.', chunks: [stats, oldStream] },
    { id: 'technical', question: 'How do alt-fee app shards let Quilibrium services run during the token rollout?', expected: 'Explain the demonstrated alt-fee mechanism and how it supported services during token-shard lock.', chunks: [earlyStatus, status] },
  ];
}

async function main() {
  const [arm, directory] = process.argv.slice(2);
  const traceFiles: Record<string, string> = {
    'index-before': 'index-trace.json',
    'index-after': 'index-trace-candidate.json',
    'index-semantic': 'index-trace-semantic.json',
    'index-edited': 'index-trace-edited.json',
  };
  assert(arm && directory && ['baseline', 'evidence', 'candidate-refined', ...Object.keys(traceFiles)].includes(arm),
    'Usage: status-replay <baseline|evidence|candidate-refined|index-before|index-after|index-semantic|index-edited> <results directory>');
  const apiKey = process.env.OPENROUTER_API_KEY;
  assert(apiKey, 'OPENROUTER_API_KEY is required');
  await mkdir(directory, { recursive: true });
  const fixturesPath = join(directory, 'fixtures.json');
  const captureFixtures = arm === 'baseline' && !existsSync(fixturesPath);
  let cases: Case[] = captureFixtures ? await capture() : JSON.parse(await readFile(fixturesPath, 'utf8'));
  if (captureFixtures) {
    await writeFile(fixturesPath, JSON.stringify(cases, null, 2));
  }
  if (traceFiles[arm]) {
    const raw = JSON.parse(await readFile(join(directory, traceFiles[arm]), 'utf8'));
    const traces: Trace[] = Array.isArray(raw) ? raw : raw.traces;
    cases = cases.flatMap(fixture => {
      const trace = traces.find(trace => trace.query === fixture.question);
      if (!trace) return [];
      return fixture.id === 'missing-confirmation' ? {
        ...fixture, id: 'deployment-status', chunks: trace.chunks,
        expected: 'Report the dated deployment status when present. A deployment guide alone is not confirmation.',
      } : { ...fixture, chunks: trace.chunks, releaseEvidence: undefined };
    });
    assert(cases.length === 4, 'Index replay expected four matched cases');
  }
  const manifest = arm !== 'evidence' && arm !== 'candidate-refined' ? undefined :
    (await corpus())(manifestPath, 'Officially published node version');
  const jobs = cases.flatMap(test => {
    // All non-release evidence is held constant. The extra arm isolates the new
    // release evidence from the instruction change.
    if (arm === 'evidence' && !test.releaseEvidence) return [];
    const release = test.releaseEvidence === 'stale' && manifest ? {
      ...manifest,
      published_date: '2026-11-25',
      content: manifest.content.replaceAll(/20\d\d-\d\d-\d\d/g, '2026-11-25'),
    } : manifest;
    const chunks = test.releaseEvidence && release ? [...test.chunks, release] : test.chunks;
    const baseline = systemPrompt(chunks, test.question);
    assert(baseline.includes(oldRule), 'Update replay baseline when the status rule changes');
    const system = arm === 'candidate-refined' ? baseline.replace(oldRule, experimentalRule) : baseline;
    // Keep requests tightly bounded even if fixture sizes increase.
    assert(system.length + test.question.length <= 68000, 'Fixture exceeds replay budget');
    return Array.from({ length: repetitions }, (_, index) => ({ test, sample: index + 1, chunks, system }));
  });

  // At most 16 calls per arm. Price ceilings and an input-size bound keep the
  // worst-case request estimate below the approved cap for this experiment.
  const results: unknown[] = [];
  let totalCost = 0;
  for (let offset = 0; offset < jobs.length; offset += 3) {
    const batch = jobs.slice(offset, offset + 3);
    const outputs = await Promise.allSettled(batch.map(async ({ test, sample, chunks, system }) => {
      const result = await answer(fetch, apiKey, policy, system, [{ role: 'user', content: test.question }],
        maxTokens, false, DEFAULT_OPENROUTER_CHAT_MODEL, false);
      assert.equal(result.model.provider.toLowerCase(), 'inferencenet');
      return {
        id: test.id, sample, question: test.question, expected: test.expected,
        sources: chunks.map(chunk => chunk.source_file), ...result,
      };
    }));
    for (const [index, output] of outputs.entries()) {
      if (output.status === 'fulfilled') {
        totalCost += output.value.model.cost ?? 0;
        results.push(output.value);
        console.log(arm + ' | ' + output.value.id + ' | ' + output.value.sample + ' | ' + output.value.status);
      } else {
        const { test, sample } = batch[index];
        const code = typeof output.reason?.statusCode === 'number' ? ' HTTP ' + output.reason.statusCode : '';
        results.push({ id: test.id, sample, error: 'Request failed' + code });
        console.error(arm + ' | ' + test.id + ' | Request failed' + code);
      }
    }
    writeFileSync(join(directory, arm + '.json'), JSON.stringify({ arm, totalCost, results }, null, 2));
    assert(totalCost < 0.04, 'Replay arm stopped after $0.04');
  }
  assert(results.every(result => !(result as { error?: string }).error), 'One or more requests failed');
  console.log(arm + ' | total reported cost $' + totalCost.toFixed(5));
}

main().catch(error => {
  if (error instanceof assert.AssertionError) console.error(error.message);
  else {
    const code = typeof error?.code === 'string' && /^[A-Z0-9_]+$/.test(error.code) ? ' ' + error.code : '';
    console.error('Status replay stopped (' + (error instanceof Error ? error.name : 'unknown error') + code + ')');
  }
  process.exitCode = 1;
});
