import seedCapabilities from '../../../docs/status/capabilities.json';
import seedNetwork from '../../../docs/status/network.json';
import seedRelease from '../../../docs/status/node-release.json';
import type { SourceReference } from '../rag/types';
import { detectStatusTopics } from './intents';
import {
  capabilityObservation, EXPLORER_SOURCE, MAINNET_SOURCE, networkObservation, nodeObservation,
  RELEASE_SOURCE, STATUS_URL, type AvailabilityKey, type CapabilityObservation, type NetworkObservation,
  type NodeObservation,
} from './observations';

const MAX_AVAILABILITY_AGE_MS = 36 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 2500;
type DatedRecord = { observedAt: string };
type Loaded<T> = { value: T | undefined; refreshed: boolean };
type StatusResult = { text: string; sources: SourceReference[] };

function keepNewest<T extends DatedRecord>(previous: T | undefined, incoming: T | undefined): T | undefined {
  return incoming && (!previous || Date.parse(incoming.observedAt) > Date.parse(previous.observedAt)) ? incoming : previous;
}

const labels: Record<AvailabilityKey, string> = {
  deployment: 'Permissionless third-party app deployment',
  bridge: 'The QUIL/wQUIL bridge',
  megaRpc: 'Public MegaRPC access',
};

function dailyCheckOverdue(observedAt: string, now: number): boolean {
  const expected = new Date(now);
  expected.setUTCHours(6, 0, 0, 0);
  // The sync starts at 06:00 UTC. Allow until 07:00 for GitHub scheduling and publication.
  if (now < expected.getTime() + 60 * 60 * 1000) expected.setUTCDate(expected.getUTCDate() - 1);
  return Date.parse(observedAt) < expected.getTime();
}

export function createStatusResolver({ fetchStatus = (url, init) => fetch(url, init), now = Date.now }: {
  fetchStatus?: typeof fetch;
  now?: () => number;
} = {}) {
  let retainedRelease = parseDated(nodeObservation, seedRelease);
  let retainedNetwork = parseDated(networkObservation, seedNetwork);
  let retainedCapabilities: CapabilityObservation = capabilityObservation.parse(seedCapabilities);

  async function load<T>(file: string, parse: (data: unknown) => T | undefined, signal?: AbortSignal): Promise<T | undefined> {
    const timeout = AbortSignal.timeout(FETCH_TIMEOUT_MS);
    try {
      const response = await fetchStatus(STATUS_URL + file, {
        cache: 'no-store', signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      if (response.ok) return parse(await response.json());
    } catch {
      signal?.throwIfAborted();
    }
    return undefined;
  }

  function parseDated<T extends DatedRecord>(schema: { safeParse: (input: unknown) => { success: true; data: T } | { success: false } }, input: unknown): T | undefined {
    const result = schema.safeParse(input);
    return result.success && Date.parse(result.data.observedAt) <= now() ? result.data : undefined;
  }

  async function release(signal?: AbortSignal): Promise<Loaded<NodeObservation>> {
    const incoming = await load('node-release.json', value => parseDated(nodeObservation, value), signal);
    retainedRelease = keepNewest(retainedRelease, incoming);
    return { value: retainedRelease, refreshed: !!incoming && incoming.observedAt === retainedRelease?.observedAt &&
      incoming.version === retainedRelease?.version };
  }

  async function network(signal?: AbortSignal): Promise<Loaded<NetworkObservation>> {
    const incoming = await load('network.json', value => parseDated(networkObservation, value), signal);
    retainedNetwork = keepNewest(retainedNetwork, incoming);
    return { value: retainedNetwork, refreshed: !!incoming && JSON.stringify(incoming) === JSON.stringify(retainedNetwork) };
  }

  async function capabilities(signal?: AbortSignal) {
    const incoming = await load('capabilities.json', value => {
      const parsed = capabilityObservation.safeParse(value);
      if (!parsed.success || Object.values(parsed.data).some(item => Date.parse(item.observedAt) > now())) return;
      return parsed.data;
    }, signal);
    if (incoming) {
      retainedCapabilities = {
        shardOut: keepNewest(retainedCapabilities.shardOut, incoming.shardOut),
        deployment: keepNewest(retainedCapabilities.deployment, incoming.deployment),
        bridge: keepNewest(retainedCapabilities.bridge, incoming.bridge),
        megaRpc: keepNewest(retainedCapabilities.megaRpc, incoming.megaRpc),
      };
    }
    return { value: retainedCapabilities, incoming };
  }

  return async function resolve(query: string, previousQuestion?: string, signal?: AbortSignal): Promise<StatusResult | undefined> {
    const topics = detectStatusTopics(query, previousQuestion);
    if (topics.length === 0) return;
    const [node, stats, caps] = await Promise.all([
      topics.includes('node') ? release(signal) : undefined,
      topics.includes('network') ? network(signal) : undefined,
      topics.some(topic => topic === 'shardOut' || topic in labels) ? capabilities(signal) : undefined,
    ]);

    const sources: SourceReference[] = [];
    function cite(url: string, title: string, date: string) {
      const existing = sources.find(entry => entry.url === url);
      if (existing) return `[${existing.index}]`;
      const index = sources.length + 1;
      sources.push({ index, id: -index, file: '', heading: null, url, title,
        published_date: date, doc_type: 'verified_status' });
      return `[${index}]`;
    }
    const dateOf = (record: DatedRecord) => record.observedAt.slice(0, 10);
    const lines: string[] = [];

    for (const topic of topics) {
      if (topic === 'node') {
        if (!node?.value) {
          lines.push(`I can't confirm the current officially published node version. Check the [official release server](${RELEASE_SOURCE}).`);
          continue;
        }
        const { value, refreshed } = node;
        const suffix = !refreshed || dailyCheckOverdue(value.observedAt, now()) ? ' The current version is unconfirmed.' : '';
        lines.push(`The official release server listed **v${value.version}** when checked on ${dateOf(value)} ${cite(RELEASE_SOURCE, 'Official node release server', dateOf(value))}.${suffix}`);
      } else if (topic === 'network') {
        if (!stats?.value) {
          lines.push(`I can't confirm current network figures. Check the [Quilibrium Explorer](${EXPLORER_SOURCE}).`);
          continue;
        }
        const { value, refreshed } = stats;
        const n = (value: number) => value.toLocaleString('en-US');
        const suffix = !refreshed || dailyCheckOverdue(value.observedAt, now()) ? ' Current figures are unconfirmed.' : '';
        lines.push(`On ${dateOf(value)}, Explorer reported **${n(value.totalShards)} shards**, **${n(value.peers)} peers**, and **${n(value.totalWorkers)} workers** ${cite(EXPLORER_SOURCE, 'Quilibrium Explorer', dateOf(value))}. Of the shards, ${n(value.healthy)} were healthy, ${n(value.warning)} needed coverage, ${n(value.haltRisk)} were at halt risk, and ${n(value.unassigned)} were unassigned.${suffix}`);
      } else if (topic === 'shardOut') {
        const record = caps?.value?.shardOut;
        if (!record) {
          lines.push('I can’t confirm when the QUIL token shard-out completed.');
          continue;
        }
        const month = new Date(`${record.effectiveDate}-01T00:00:00Z`).toLocaleDateString('en-US', {
          timeZone: 'UTC', month: 'long', year: 'numeric',
        });
        lines.push(`The **QUIL token shard-out completed in ${month}**. Mainnet moved to multiple shards. That milestone is separate from permissionless third-party app deployment ${cite(record.source, 'Mainnet rollout status', dateOf(record))}.`);
      } else if (topic === 'nonMainnet') {
        lines.push('Availability on testnet, devnet, or staging is unconfirmed. The verified lookup covers mainnet.');
      } else if (topic === 'unknown') {
        lines.push("I can't confirm that current status from verified evidence.");
      } else {
        const record = caps?.value?.[topic];
        if (!record) {
          lines.push(`${labels[topic]} is unconfirmed.`);
          continue;
        }
        const state = record.state === 'public' ? 'publicly available' : 'unavailable to the public';
        const refreshed = JSON.stringify(caps?.incoming?.[topic]) === JSON.stringify(record);
        const suffix = !refreshed || now() - Date.parse(record.observedAt) > MAX_AVAILABILITY_AGE_MS
          ? ' Current availability is unconfirmed.' : '';
        lines.push(`${labels[topic]} was last confirmed **${state}** on ${dateOf(record)} ${cite(record.source, 'Mainnet availability evidence', dateOf(record))}.${suffix}`);
      }
    }
    if (/\b(?:full(?:y)? decentrali[sz]|when|date|eta)\b/i.test(query) && topics.includes('deployment')) {
      lines.push('I have no verified rollout date for public deployment.');
    }
    if (/\b(?:how (?:does|do|can|is|are) .*(?:deploy|verify|work|bridge|built)|what.*required|requirements|mechanism)\b/i.test(query)) {
      if (topics.includes('deployment')) lines.push(
        'In the documented deployment workflow, Bedlam compiles the QCL app into garbled circuits and qclient submits the application and its schema to the network. The [deployment guide](https://docs.quilibrium.com/docs/build/applications/deploying-to-the-network/) explains the steps.',
      );
      if (topics.includes('bridge')) lines.push(
        'The documented bridge design monitors Ethereum for mint and burn events and uses an MPC signer on Quilibrium to sign bridge operations. The [bridge design reference](https://github.com/Quilibrium-Community/quily/blob/main/docs/custom/gap-analysis/Bridge-QUIL-wQUIL-Cross-Chain.md) explains what the design verifies.',
      );
    }
    return { text: lines.join('\n\n'), sources };
  };
}

export const resolveVerifiedStatus = createStatusResolver();
