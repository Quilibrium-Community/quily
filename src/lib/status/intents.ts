import type { AvailabilityKey } from './observations';

type StatusTopic = 'node' | 'network' | 'shardOut' | AvailabilityKey | 'nonMainnet' | 'unknown';

const current = /\b(?:today|currently|current|latest|newest|now|yet|still|status|when|eta|already)\b/i;
const historical = /^(?:was|were|did)\b|\b(?:at launch|at the time|back then|yesterday|last (?:week|month|year)|historical(?:ly)?|original(?:ly)?|(?:in|as of) 20\d\d|what (?:did|was|were)|how many .* (?:were|did)|what changed in|changelog|release notes for)\b/i;
const project = /\b(?:q|quil(?:ibrium|gonna)?|qnode|qclient|qconsole|q console|qstorage|qkms|quorum|mainnet)\b/i;
const network = /\b(?:q|quilibrium|mainnet|the network)\b/i;
const operations = /\b(?:open|public|live|deploy\w*|launch\w*|use[ds]?|available|permissionless|working|ready|shipp?\w*|released|enabled|online|supported|paid|send|transfer|install|upgrade|reopened)\b/i;
const yesNo = /(?:^|[?.!,;]\s*|\band\s+)(?:is|are|can|has|have)\b/i;
const followUp = /^(?:(?:and|what about) )?(?:now|today|currently|still|(?:has|did) (?:it|that) (?:changed?|ship|launch)|(?:is|are) (?:it|that|they) (?:live|open|available|out|ready|working)(?: (?:yet|now|today))?)[?!.\s]*$/i;
const existingHosting = /(\b(?:anything|everything|apps?|applications?|software|workloads?|services?|functions?|databases?)\s+)(?:currently|already)\s+(?=(?:deployed|hosted|running)\s+(?:on|in|with)\b)/gi;
const futureHosting = /\b(?:will|would|could)\b[^!?;]*\b(?:live|run|work|be hosted) (?:on|in|with)\b/i;

function topicsFor(query: string, resolveFollowUp = false): StatusTopic[] {
  // In a portability question, timing attached to the existing workload does not describe the destination.
  const statusWording = futureHosting.test(query) ? query.replace(existingHosting, '$1') : query;
  const asksCurrent = resolveFollowUp || current.test(statusWording);
  if (!resolveFollowUp && historical.test(query) && !/\b(?:today|now|currently|latest)\b/i.test(query)) return [];

  const availability = asksCurrent || (yesNo.test(query) && operations.test(query));
  const scoped = project.test(query);
  const otherNetwork = !scoped && /\b(?:ethereum|bitcoin|solana|monero|polygon|avalanche|cosmos|cardano|polkadot|ipfs)\b/i.test(query);
  const topics = new Set<StatusTopic>();
  const node = /\b(?:node|qnode)\b/i.test(query) && !/\bnode\.js\b/i.test(query);
  const release = /\b(?:version|release|build|binary|patch)\b/i.test(query);
  const official = /\b(?:official(?:ly)?|published|shipping|released)\b/i.test(query);
  const install = /\b(?:install|upgrade) (?:to )?which version\b|^(?:what|which) version should I (?:install|upgrade to)\b/i.test(query);
  const versionNumber = /\b(?:quilibrium|quil)\s+v?\d+(?:\.\d+){2,}\b/i.test(query);
  if (!otherNetwork && (node && release || versionNumber || install) &&
      (asksCurrent || official || /\b(?:install|upgrade)\b/i.test(query))) topics.add('node');

  const quantity = /\b(?:how many|number of|count of) (?:active |healthy |total )?(?:shards|peers|provers|workers)\b/i;
  if (!otherNetwork && (/^(?:\/|quilibrium |network )?stats?[?!.]*$/i.test(query.trim()) ||
      /\b(?:network (?:stats|statistics|health)|(?:shard|peer|worker) count)\b/i.test(query) ||
      (quantity.test(query) && !/\b(?:hypergraph|per shard|per node|needs? to|shard needs?|assign\w*)\b/i.test(query)))) topics.add('network');

  const fullRollout = /\b(?:fully decentrali[sz]\w*|(?:full|complete) decentrali[sz]\w*)\b/i.test(query) &&
    (scoped || /\b(?:it|the network)\b/i.test(query));
  const sharding = /\b(?:shard[ -]?out|multi.shard operation|(?:split|splitting) (?:the )?token across shards|(?:multiple|only one|single) shards?)\b/i;
  if ((fullRollout && availability) ||
      (sharding.test(query) && (scoped || /\b(?:shard[ -]?out|only one shard)\b/i.test(query)) &&
        (asksCurrent || yesNo.test(query)))) topics.add('shardOut');

  const appDeployment = /\b(?:deploy\w*|launch\w*|run|put)\b/i.test(query) &&
    /\b(?:d?apps?|applications?|smart contracts?|software|dex|external developers?)\b/i.test(query) &&
    (scoped || /\b(?:third[ -]party|permissionless(?:ly)?|external developers?)\b/i.test(query));
  if (availability && (fullRollout || appDeployment)) topics.add('deployment');
  if ((availability || /^can I bridge\b/i.test(query)) &&
      /\b(?:bridge|bridging|cross[ -]mint|ethereum gateway)\b/i.test(query) &&
      (scoped || /\b(?:cross[ -]mint|ethereum gateway|the bridge|wquil)\b/i.test(query))) topics.add('bridge');
  if (availability && /\bmega[ -]?rpc\b/i.test(query)) topics.add('megaRpc');

  if (topics.size === 0 && network.test(query) &&
      /\b(?:what(?:'s| is) (?:the )?(?:latest|current status)|how (?:are things going|is .* doing)|any (?:news|updates) on|network status|state of (?:the )?network)\b/i.test(query)) {
    topics.add('network');
    topics.add('shardOut');
    topics.add('deployment');
  }
  const rewards = /\b(?:prover|node|mining) rewards?\b|^(?:are|have) rewards?\b/i.test(query);
  const implementation = /\b(?:consensus|cryptography|encryption|storage proofs?|commands?|protocol|feature)\b/i.test(query);
  const currentOperation = /\b(?:available|live|shipped|launched|released|enabled|online|working|paid|open to (?:the public|everyone))\b/i.test(query);
  const deploymentState = /\b(?:used|in use|live|enabled|active|activated|shipped|deployed|launched|released|rolled out|switched on|turned on|running)\b/i;
  const nativeTransfer =/\b(?:send|transfer)\b.*\b(?:native|natively|quil|mainnet)\b/i.test(query);
  // Which cryptographic primitives the protocol uses is documented from the monorepo
  // source (Post-Quantum-Cryptography-Migration.md), so those questions get the documented
  // answer instead of the unverified-status refusal. Before this, "Does Quilibrium use
  // post-quantum cryptography?" was refused outright (2026-12-15).
  const cryptoPrimitive = /\b(?:quantum|pqc?|elliptic[ -]curves?|ecc|picnic|mpc[ -]in[ -]the[ -]head|falcon|fn-dsa|ntru|sntrup761|lattice|kzg|verkle|bls(?:48-?581)?|ed448|x448|decaf448|bulletproofs?|jellyfish|merkle|qct3)\b/i;
  if (topics.size === 0 && (scoped || rewards) && !cryptoPrimitive.test(query) &&
      ((availability && (currentOperation || nativeTransfer || resolveFollowUp || (release && (asksCurrent || official)))) ||
        // A design question ("Is the protocol open source?", "Does Q use encryption for
        // storage?") is answered by the docs. Only deployment-state wording about a feature
        // ("Is recursive STARK consensus used?", "... still ...") needs verified evidence.
        // Before 2026-12-15 any is/are/does/do question naming a feature was refused.
        (implementation && (asksCurrent || deploymentState.test(query))))) topics.add('unknown');
  if (topics.size > 0 && /\b(?:testnet|devnet|staging|localnet)\b/i.test(query)) return ['nonMainnet'];
  return [...topics];
}

export function detectStatusTopics(query: string, previousQuestion?: string): StatusTopic[] {
  if (previousQuestion && followUp.test(query.trim())) return topicsFor(previousQuestion, true);
  return topicsFor(query.trim());
}
