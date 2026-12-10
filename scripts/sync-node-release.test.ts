import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, rmdir } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { parseNodeRelease, syncNodeRelease } from './sync-node-release.js';
import { createStatusResolver } from '../src/lib/status/resolve';
import { computeStats } from '../src/lib/networkStats';

const release = [
  'node-2.1.0.25-linux-amd64',
  'node-2.1.0.25-linux-amd64.dgst',
  'node-2.1.0.25-linux-amd64.dgst.sig.1',
  'node-2.1.0.25-darwin-arm64',
  'node-2.1.0.25-darwin-arm64.dgst',
].join('\r\n');

test('extracts one published version from the binary and digest entries', () => {
  assert.equal(parseNodeRelease(release), '2.1.0.25');
  assert.equal(parseNodeRelease(release.replaceAll('2.1.0.25', '2.1.0.26.1')), '2.1.0.26.1');
  assert.throws(() => parseNodeRelease('<html>Server error</html>'));
  assert.throws(() => parseNodeRelease('node-2.1.0.25-linux-amd64'));
  assert.throws(() => parseNodeRelease(release + '\n' + release.replaceAll('2.1.0.25', '2.1.0.26.1')));
});

test('records successful checks and keeps the last observation when a refresh fails', async () => {
  const parent = path.resolve('.temp');
  await mkdir(parent, { recursive: true });
  const scratch = await mkdtemp(path.join(parent, 'node-release-test-'));
  const destination = path.join(scratch, 'release.md');
  const observation = path.join(scratch, 'node-release.json');
  try {
    const fetchManifest = async () => new Response(release);
    const firstCheck = new Date('2027-01-10T07:01:00Z');
    await syncNodeRelease(destination, fetchManifest, firstCheck, observation);
    const first = await readFile(destination, 'utf8');
    assert.match(first, /Officially published node version:\*\* `v2\.1\.0\.25`/);
    assert.match(first, /checked on 2027-01-10/);
    const firstRecord = await readFile(observation, 'utf8');

    await assert.rejects(syncNodeRelease(destination, async () => new Response('', { status: 503 }), firstCheck, observation));
    await assert.rejects(syncNodeRelease(destination, async () => new Response('<html>Wrong response</html>'), firstCheck, observation));
    await assert.rejects(syncNodeRelease(destination, async () => { throw new Error('test timeout'); }, firstCheck, observation));
    assert.equal(await readFile(destination, 'utf8'), first);
    assert.equal(await readFile(observation, 'utf8'), firstRecord);

    const secondCheck = new Date('2027-01-11T07:01:00Z');
    await syncNodeRelease(destination, async () => new Response(release.replaceAll('2.1.0.25', '2.1.0.26')), secondCheck, observation);
    await syncNodeRelease(destination, fetchManifest, firstCheck, observation);
    const resolve = createStatusResolver({
      fetchStatus: async () => new Response(await readFile(observation, 'utf8')),
      now: () => Date.parse('2027-01-11T08:00:00Z'),
    });
    const answer = await resolve('Which version of the Quilibrium node is officially published?');
    assert.match(answer!.text, /2\.1\.0\.26.*2027-01-11/);
    assert.doesNotMatch(answer!.text, /unconfirmed/);
    assert.match(await readFile(destination, 'utf8'), /checked on 2027-01-11/);
  } finally {
    await rm(destination, { force: true });
    await rm(observation, { force: true });
    await rmdir(scratch);
  }
});

test('malformed successful Explorer responses cannot become a network observation', async () => {
  const originalFetch = globalThis.fetch;
  const shard = { filter: 'shard', counts: { active: 0 }, size_bytes: '123', active_workers: 0 };
  let shards: unknown[] = [shard];
  let peers: unknown[] = [{ peer_id: 'peer-id' }];
  try {
    globalThis.fetch = async input => Response.json(String(input).endsWith('/shards') ? shards : peers);
    assert.equal((await computeStats()).unassigned, 1);
    shards = [{ size_bytes: '123' }];
    await assert.rejects(computeStats());
    shards = [shard];
    peers = [{ unexpected: 'malformed-peer' }];
    await assert.rejects(computeStats());
  } finally {
    globalThis.fetch = originalFetch;
  }
});
