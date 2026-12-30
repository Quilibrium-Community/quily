---
title: "Quilibrium Network Status: Mainnet Is Live, What Is Open and What Is Still Coming"
source: Discord announcements and recaps (October to November 2026), livestream transcripts, maintainer confirmation
date: 2026-12-30
type: technical_reference
topics:
  - network status
  - what is the status of the network
  - mainnet status
  - is mainnet live
  - has mainnet launched
  - mainnet launch
  - state of the network
  - what has Quilibrium shipped
  - what is live
  - what works now
  - what can I use today
  - what is available
  - is the bridge working
  - is the bridge live
  - bridge status
  - can I bridge QUIL
  - are transactions live
  - can I send QUIL
  - transfer QUIL
  - mining rewards
  - are rewards live
  - am I earning
  - are node rewards being paid
  - shard-out
  - shard out
  - full decentralization
  - fully decentralized
  - token shards
  - coverage halt
  - shield-all
  - legacy coins
  - can I build an app on Quilibrium
  - deploy an app
  - permissionless
  - token app
  - alt-fee basis
  - official release
  - is 2.1.0.25 released
  - Quorum
  - Klearu
  - MetaVM
  - MegaRPC
  - QNS
---

# Quilibrium Network Status: Mainnet Is Live, What Is Open and What Is Still Coming

**Read this before answering any "does X work / is X live / what's the status" question.** Status as of **2026-11-02**, release status updated **2026-11-18**, MegaRPC and Q Console preview status updated **2026-12-01**. The rollout safeguards and archive dependency are covered in the dated note below.

## The short answer

**Mainnet is live across multiple shards.** The QUIL token shard-out finished in October 2026, enabling native QUIL transfers and prover rewards. Permissionless app deployment is a separate milestone for decentralization. As of December 28, 2026, outside developers could not deploy their own QCL apps on mainnet. Cassandra Heart confirmed that QClient and its interaction with the network still needed additional support.

Quorum, the Q Console services and QNS have been usable for months. Klearu and MetaVM are released as open-source toolkits; they come to the network itself in v2.1.1. As of December 28, 2026, MegaRPC was running internally and its public release was still pending.

As of December 28, 2026, the network remained in a **stabilisation phase**. See the [official release server](https://releases.quilibrium.com/release) for the published node version. The December status update discussed reopening the bridge, opening the token to applications, and enabling outside developers to deploy apps.

| ✅ Live today | ⏳ Still to come |
|---|---|
| **Mainnet** with the QUIL token shards running | **The Bridge** re-opening (QUIL and wQUIL) |
| **Mining rewards** issued to provers | **Token applications** (the "token app" is being re-tried) |
| **QUIL transfers** on the Quilibrium network, including confidential ("shielded") coins | **Apps from external developers** on the network |
| **Legacy coin migration** with `qclient token shield-all` | |
| **Post-quantum cryptography** across the core protocol (since v2.1.0.25) | |
| **Quorum**, **Q Console** (QStorage, QKMS, Identity and Authorization, QQ, QPing), **QNS** (MegaRPC: internal use only, see below) | **Klearu**, **MetaVM** and **Balance** on the network (v2.1.1); today they are open-source toolkits |

**Both halves are true at once.** The network is live and working, while the bridge and app deployment by outside developers are not open yet.

---

## Emergency halt and archive-node dependency

**Temporary emergency halt.** According to the [maintainer report](https://github.com/Quilibrium-Community/quily/issues/188), Cassie said she has a temporary “panic button” to halt mainnet in a security emergency while the network stabilizes. See [Asset Freezing and Sovereignty](Asset-Freezing-And-Sovereignty.md) for the protocol's rules on freezing individual QUIL funds.

**Archive nodes and decentralization.** Mainnet remains partly centralized because it depends on archive nodes for normal operation. If too few archive nodes are available, the network can stop producing frames. According to the same maintainer report, this dependency is expected to last until v2.1.1. The [February 1 livestream](../transcriptions/2026-02-01_qconsole-qkms-quark-launch.md) describes a resolved incident that exposed the risk to frame production when too few archive nodes were available. The [November 21 livestream](../transcriptions/2026-11-21_quilibrium-mainnet-roadmap-news.md) describes the archive nodes' role in retaining network data for recovery.
**Why recursive STARKs remove the archive dependency.** Each global frame has a size overhead that limits how many shard proofs can land in it. Recursive STARKs fold many proofs into one, which removes that limit and makes frame verification much faster. Without them, a node that is not an archive would have to repeat the archive's work on top of its own, so a network without archive nodes is not possible until they ship (Cassie, Discord, 2026-12-15 and 2026-12-17). The work is targeted at the 2.1.0.26 line; as of 2026-12-21 the signed release manifest still lists 2.1.0.25.

## What happened, in order

This matters because older material in the knowledge base (written before late October 2026) describes the earlier state.

- **Until mid-2026:** mainnet ran, but the QUIL token shards were locked pending the shard-out, so token transfers and reward payouts were switched off while Q Console services ran on an alt-fee basis.
- **2026-10-19:** `v2.1.0.25` released to the archives and operators, together with a long run of fixes by the core team and community contributors (app shards producing frames, archive alignment, committee handoffs).
- **2026-10-21 to 10-25:** app shards climbed from roughly 50 of 103 producing to 96 and then 101 of 105. Rewards looked low because the only shards hosting the QUIL token had over a million logical shards each; more shards are expected to raise earnings per logical shard.
- **2026-10-26:** `.25.103` with seniority and data-availability proof changes. Cassie described the team as "extremely close".
- **2026-10-27 (GLOBAL frame 943,920, epoch 1311):** several consensus rules switched on (stricter peer checks, replay guards, anchored issuance) and legacy coin shielding opened. Storage proofs moved from KZG to post-quantum hash proofs a few epochs later, at epoch 1314.
- **2026-10-28:** the first post-quantum confidential coin transaction was processed (a legacy coin shielded into the new format). It exposed a tree-rebuild stall that was then fixed.
- **2026-10-29:** `.25.111`. Frame times returned to the 10-second baseline and **rewards were being actively issued** again.
- **2026-11-02:** consistent 10-second frames celebrated by the community; a wave of roughly 500 batched shield transactions temporarily stalled about a quarter of the shards and fixes were in progress.
- **2026-11-18:** Cassie announced that **`v2.1.0.25` has been officially released** and asked operators to upgrade at their earliest convenience. `2.1.0.24` is no longer the current release.

---

## Shipped by Quilibrium Inc. and usable now

| Product | Status |
|---|---|
| **Quorum** | Live. The E2EE group messenger, free, no phone number. Mobile app released; desktop/web at app.quorummessenger.com. Flagship consumer product and should get real prominence in any "what has shipped" answer |
| **Q Console services** | Live: QStorage, QKMS, Identity and Authorization, QQ, QPing, and F(x) (Lambda-like serverless functions, deployed by December 7, 2026). Quark and managed Hypersnap hosting are listed as coming soon. The December 1 dev preview showed Relational (SQL databases, MySQL first) and QClient connected to devnet. [December 7 community recap](https://github.com/Quilibrium-Community/quily/blob/264fbcabc7d44bb26a40751699dc98d429a7d9b3/docs/discord/general-recap/2026-12-07.md) |
| **QNS** | Live at names.quilibrium.com. Register `@name` handles and the `.q` namespace. No mainstream browser resolves `.q` domains natively yet, so pointing a `.q` name at a server is not possible today |
| **MegaRPC** | ORAM-based private RPC, used internally by Quorum Mobile's wallet and the QNS backend. Public access was still pending as of December 28, 2026. The QUIL/wQUIL bridge depends on its release. See the [December 26 community recap](../discord/general-recap/2026-12-26.md). |
| **Klearu** | Shipped and open source as a toolkit. Private LLM inference and training runtime over two-party computation. Network integration is planned for v2.1.1 |
| **MetaVM** | Shipped as tooling. Prover and verifier across RISC-V, EVM and Solana BPF. Network integration is planned for v2.1.1, together with Klearu and Balance (Equinox and Event Horizon are no longer on the release roadmap; see [Release Roadmap](Quilibrium-Release-Roadmap.md)) |
| **Mainnet and proving** | Running, with rewards flowing. Post-quantum since v2.1.0.25: signatures, identity, transport, state and storage proofs and confidential transfers all use post-quantum cryptography. See [Post-Quantum Cryptography Migration](Post-Quantum-Cryptography-Migration.md) |

## Token, rewards and wallets

- **Rewards:** provers are being issued rewards. Amounts per node can look small because issuance follows logical-shard coverage and the QUIL shards are currently the only shards deployed; it is expected to grow once storage and processing capacity are unlocked and more app shards come online.
- **Transfers and privacy:** QUIL transfers on the Quilibrium network work, and transfers are confidential by design (sender, receiver and amount are encrypted, so there is no Etherscan-style public explorer for token movements).
- **Moving old (2.0 era) coins:** `qclient token legacy` reads what an old identity holds; `qclient token shield-all` moves legacy coins into the new shielded format. Pre-`.25` coins are not lost as long as the old `.config/` folder and `keys.yml` are kept. Never upload `config.yml` or `keys.yml` anywhere. Shielding runs in batches (about 5 minutes of proof building per batch on a normal node, so large wallets take days), and operators were asked to pace large runs rather than fire everything at once.
- **Quorum account addresses** (the `0x` address used for QNS names) cannot receive QUIL today.

---

## Still to come

The core team's own order of work is: all app shards operational, keep them operational as nodes come and go, then optimise frame intervals. Those steps describe network stabilisation. Outside developers also need QClient and network support for app deployment.

| Capability | Status |
|---|---|
| **The Bridge (QUIL and wQUIL)** | **Not open yet.** Expected to return after the network has settled. It will support **two-way transfers from the start**, between Ethereum and Quilibrium. The page at `quilibrium.com/bridge` was not published as of 2026-11-02. See [Bridge](gap-analysis/Bridge-QUIL-wQUIL-Cross-Chain.md) |
| **Third-party stablecoin bridging (USDC and USDT)** | Planned and unavailable as of December 13, 2026. The design would let users bridge existing supported tokens without new issuer approval. A source-chain freeze during the wait for finality can stop the transfer. See the [December 5 community recap](../discord/general-recap/2026-12-05.md). |
| **Token applications** | The team described "approaching re-trying the token app" in late October. Not released as of 2026-11-02 |
| **QCL apps from external developers** | Unavailable as of December 28, 2026. Outside developers need additional support in QClient and its interaction with mainnet. |

Bridging instructions in the documentation describe how the bridge works once it is running; it is not open today.

### Why alt-fee-basis services exist

Quilibrium ships **alt-fee-basis app shards**: a shard type that is not consensus-bearing but still commits at the global level. That is why the Q Console services could launch long before the token shards were running.

---

## Shard coverage, briefly

| Coverage level | Provers | Meaning |
|---|---|---|
| **Halt risk** | fewer than 3 | Shard cannot progress |
| **Needs coverage** | 3 to 5 | Shard continues |
| **Healthy** | 6 or more | Ideal, maximum resilience |

The Network Health Snapshot in the knowledge base carries the latest figures; on 2026-11-02 all 107 shards were in the healthy band.

---

## In short

- Mainnet is live, rewards are being issued and QUIL moves on the network.
- The bridge and token app are separate rollout items. Third-party QCL app deployment still needed QClient and network support as of December 28, 2026.
- Mainnet has launched and the shard-out finished in October 2026. Material saying otherwise predates that.
- The bridge is not open.
- Detailed technical documentation describes a design. Whether a feature is live depends on a dated status source.
- The Discord announcements carry the week-to-week picture.

---

*Last updated: 2026-12-30*
