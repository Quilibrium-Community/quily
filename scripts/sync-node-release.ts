import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { nodeObservation, RELEASE_SOURCE, STATUS_DIRECTORY } from '../src/lib/status/observations.js';
import { saveObservation, writeAtomicFile } from './status-observation-file.js';

const manifestUrl = RELEASE_SOURCE;
const outputPath = 'docs/custom/auto/Official-Node-Release.md';

export function parseNodeRelease(manifest: string): string {
  const entries = new Set(manifest.split(/\r?\n/).map(line => line.trim()));
  const versions = new Set<string>();
  for (const entry of entries) {
    const binary = /^node-(\d+(?:\.\d+){2,})-(?:linux|darwin)-(?:amd64|arm64)$/.exec(entry);
    if (!binary) continue;
    if (!entries.has(entry + '.dgst')) throw new Error('Node release manifest is missing a binary digest');
    versions.add(binary[1]);
  }
  if (versions.size !== 1) throw new Error('Node release manifest did not identify one published version');
  return [...versions][0];
}

export async function syncNodeRelease(
  destination = outputPath,
  request = fetch,
  checkedAt = new Date(),
  observationPath?: string,
): Promise<string> {
  const response = await request(manifestUrl, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Node release manifest returned HTTP ${response.status}`);
  const version = parseNodeRelease(await response.text());
  if (observationPath) {
    const observation = nodeObservation.parse({ version, observedAt: checkedAt.toISOString() });
    const saved = await saveObservation(observationPath, observation, value => {
      const parsed = nodeObservation.safeParse(value);
      return parsed.success ? parsed.data : undefined;
    });
    if (saved.observedAt !== observation.observedAt || saved.version !== observation.version) return saved.version;
  }
  const date = checkedAt.toISOString().slice(0, 10);
  const markdown = `---
title: "Quilibrium Official Node Release Server Check"
date: ${date}
type: official_node_release
source_url: ${manifestUrl}
---

# Quilibrium Official Node Release Server Check

**Officially published node version:** \`v${version}\`, as listed by the [Quilibrium release server](${manifestUrl}) when checked on ${date}.

This confirms the published version on the check date. For a later date, consult the release server again. A GitHub merge or a community binary can include a different version without changing the official listing.
`;
  // Validate the response before replacing the last successful observation.
  await writeAtomicFile(destination, markdown);
  return version;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  syncNodeRelease(outputPath, fetch, new Date(), STATUS_DIRECTORY + '/node-release.json')
    .then(version => console.log(`Read official node release v${version}`))
    .catch(error => {
      console.error(`Could not refresh the official node release: ${error.message}`);
      process.exitCode = 1;
    });
}
