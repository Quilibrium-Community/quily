import { z } from 'zod';

export const RELEASE_SOURCE = 'https://releases.quilibrium.com/release';
export const EXPLORER_SOURCE = 'https://dashboard.quilibrium.com/';
export const MAINNET_SOURCE = 'https://github.com/Quilibrium-Community/quily/blob/main/docs/custom/Mainnet-Status-What-Is-Live.md';
export const STATUS_DIRECTORY = 'docs/status';
export const STATUS_URL = 'https://raw.githubusercontent.com/Quilibrium-Community/quily/main/' + STATUS_DIRECTORY + '/';
export const QUILIBRIUM_GUILD = '1212446221395042335';
export const OFFICIAL_ANNOUNCEMENTS = '1212447064861184060';

const time = z.string().datetime();
const count = z.number().int().nonnegative().safe();
export const nodeObservation = z.object({
  observedAt: time,
  version: z.string().regex(/^\d+(?:\.\d+){2,}$/),
});
export const networkObservation = z.object({
  observedAt: time,
  totalShards: count.positive(),
  peers: count,
  totalWorkers: count,
  healthy: count,
  warning: count,
  haltRisk: count,
  unassigned: count,
}).refine(value => value.healthy + value.warning + value.haltRisk + value.unassigned === value.totalShards);

function isCapabilitySource(value: string) {
  if (value === MAINNET_SOURCE) return true;
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.origin === 'https://discord.com' &&
    new RegExp(`^/channels/${QUILIBRIUM_GUILD}/${OFFICIAL_ANNOUNCEMENTS}/\\d+$`).test(url.pathname);
}

const capabilityEvidence = z.object({
  observedAt: time,
  source: z.string().url().refine(isCapabilitySource),
});
const availability = capabilityEvidence.extend({ state: z.enum(['public', 'unavailable']) });
export const capabilityObservation = z.object({
  shardOut: capabilityEvidence.extend({
    state: z.literal('complete'),
    effectiveDate: z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/),
  }).optional(),
  deployment: availability.optional(),
  bridge: availability.optional(),
  megaRpc: availability.optional(),
});

export type NodeObservation = z.infer<typeof nodeObservation>;
export type NetworkObservation = z.infer<typeof networkObservation>;
export type CapabilityObservation = z.infer<typeof capabilityObservation>;
export type AvailabilityKey = 'deployment' | 'bridge' | 'megaRpc';
