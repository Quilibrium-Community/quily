import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CASSIE_USER_ID } from './recap-filter.js';
import type { DiscordMessage } from './types.js';
import { collectVerifiedCapabilities } from './verified-capabilities.js';

const guild = '1212446221395042335';
const channel = '1212447064861184060';
const now = Date.parse('2026-12-10T12:00:00Z');
const statement = (content: string, timestamp = '2026-12-10T10:00:00Z', authorId = CASSIE_USER_ID): DiscordMessage => ({
  id: '1234567890', author: { id: authorId, username: 'test', global_name: null },
  content, timestamp, channel_id: channel, embeds: [], attachments: [],
});

test('advances explicit mainnet capability evidence and keeps the original message date', () => {
  const first = collectVerifiedCapabilities({}, [
    statement('Third-party app deployment on mainnet is now open to everyone.'),
    statement('MegaRPC is publicly available.'),
  ], guild, channel, now);
  assert.equal(first.deployment?.state, 'public');
  assert.equal(first.deployment?.observedAt, '2026-12-10T10:00:00.000Z');
  assert.equal(first.deployment?.source, `https://discord.com/channels/${guild}/${channel}/1234567890`);
  assert.equal(first.megaRpc?.state, 'public');
  const next = collectVerifiedCapabilities(first, [
    statement('MegaRPC is unavailable to the public.', '2026-12-10T11:00:00Z'),
    statement('MegaRPC is publicly available.'),
  ], guild, channel, now);
  assert.equal(next.megaRpc?.state, 'unavailable');
  assert.equal(next.megaRpc?.observedAt, '2026-12-10T11:00:00.000Z');
});

test('keeps roadmap, preview, quotation and untrusted publication out of verified status', () => {
  const ambiguities = [
    'MegaRPC should be publicly available tomorrow.',
    'MegaRPC is publicly available on devnet.',
    '> The QUIL/wQUIL bridge is open to everyone.',
    'The QUIL/wQUIL bridge is open to everyone. That is what we hope to be able to say next week.',
    'Follow up to the 2.1.0.26.1 bump.',
  ].map(text => statement(text));
  assert.deepEqual(collectVerifiedCapabilities({}, [
    ...ambiguities,
    statement('MegaRPC is publicly available.', '2026-12-10T10:00:00Z', '111'),
    statement('MegaRPC is publicly available.', '2026-12-11T00:00:00Z'),
  ], guild, channel, now), {});
  assert.deepEqual(collectVerifiedCapabilities({}, [statement('MegaRPC is publicly available.')], guild, '111', now), {});
});
