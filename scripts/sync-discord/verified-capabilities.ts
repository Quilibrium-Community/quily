import { capabilityObservation, OFFICIAL_ANNOUNCEMENTS, QUILIBRIUM_GUILD, STATUS_DIRECTORY, type AvailabilityKey, type CapabilityObservation } from '../../src/lib/status/observations.js';
import { readObservationFile, writeAtomicFile } from '../status-observation-file.js';
import { CASSIE_USER_ID } from './recap-filter.js';
import type { DiscordMessage } from './types.js';

const statusPath = STATUS_DIRECTORY + '/capabilities.json';
const subjects: Record<AvailabilityKey, string> = {
  deployment: '(?:permissionless third-party (?:app |application )?deployment|third-party (?:app |application )?deployment on (?:quilibrium )?mainnet)',
  bridge: '(?:(?:the )?quil/wquil bridge|the quilibrium bridge)',
  megaRpc: '(?:megarpc|public megarpc access)',
};
const affirmative = '(?:live for everyone|publicly available|open to (?:the public|everyone))';
const negative = '(?:unavailable to the public|not (?:yet )?publicly available|closed to (?:the public|everyone))';

/** Deliberately accept only standalone, explicit availability announcements. */
export function collectVerifiedCapabilities(
  existing: CapabilityObservation, messages: DiscordMessage[], guildId: string, channelId: string, now = Date.now(),
): CapabilityObservation {
  if (guildId !== QUILIBRIUM_GUILD || channelId !== OFFICIAL_ANNOUNCEMENTS) return existing;
  const next = { ...existing };
  for (const message of messages) {
    if (message.author.id !== CASSIE_USER_ID || message.author.bot ||
        (message.channel_id && message.channel_id !== channelId) || !/^\d+$/.test(message.id)) continue;
    const timestamp = Date.parse(message.timestamp);
    if (!Number.isFinite(timestamp) || timestamp > now) continue;

    for (const key of Object.keys(subjects) as AvailabilityKey[]) {
      const previous = next[key];
      if (previous && Date.parse(previous.observedAt) >= timestamp) continue;
      const pattern = new RegExp(`^${subjects[key]} is (?:now )?(?:(${affirmative})|${negative})[.!]?$`, 'i');
      const statement = pattern.exec(message.content.trim());
      if (!statement) continue;
      next[key] = {
        state: statement[1] ? 'public' : 'unavailable',
        observedAt: new Date(timestamp).toISOString(),
        source: `https://discord.com/channels/${guildId}/${channelId}/${message.id}`,
      };
    }
  }
  return next;
}

export async function syncVerifiedCapabilities(messages: DiscordMessage[], guildId: string, channelId: string) {
  if (guildId !== QUILIBRIUM_GUILD || channelId !== OFFICIAL_ANNOUNCEMENTS) return;
  const current = capabilityObservation.parse(await readObservationFile(statusPath) ?? {});
  const updated = collectVerifiedCapabilities(current, messages, guildId, channelId);
  if (JSON.stringify(current) !== JSON.stringify(updated)) {
    await writeAtomicFile(statusPath, JSON.stringify(updated, null, 2) + '\n');
  }
}
