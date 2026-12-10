import type { RetrievedChunk } from './types';

export const STATUS_SEARCH_COUNT = 20;

const maintainedStatusFiles = new Set([
  'custom/Mainnet-Status-What-Is-Live.md',
  'custom/gap-analysis/Bridge-QUIL-wQUIL-Cross-Chain.md',
  'custom/auto/Network-Health-Snapshot.md',
  'custom/auto/Official-Node-Release.md',
]);

/** Search rank determines relevance. Source identity determines eligibility. */
export function selectStatusChunk<T extends Pick<RetrievedChunk, 'source_file'>>(ranked: T[]): T | undefined {
  return ranked.slice(0, STATUS_SEARCH_COUNT).find(chunk => maintainedStatusFiles.has(chunk.source_file));
}
