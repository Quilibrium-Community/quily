import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectStatusChunk, STATUS_SEARCH_COUNT } from './statusSource.js';

const roadmap = { source_file: 'quilibrium-official/discover/03-q-story.md' };
const stream = { source_file: 'transcriptions/2026-03-30_state-of-union.md' };
const status = { source_file: 'custom/Mainnet-Status-What-Is-Live.md' };
const release = { source_file: 'custom/auto/Official-Node-Release.md' };

test('reserves the highest-ranked maintained status evidence', () => {
  assert.equal(selectStatusChunk([roadmap, stream, status, release]), status);
  assert.equal(selectStatusChunk([stream, release, status]), release);
});

test('does not reserve status material outside the relevance window', () => {
  assert.equal(selectStatusChunk([stream, roadmap]), undefined);
  assert.equal(selectStatusChunk([...Array(STATUS_SEARCH_COUNT).fill(stream), status]), undefined);
});
