---
title: "Quilibrium Release Roadmap (current): v2.1.1 brings MetaVM, Klearu and Balance; Equinox and Event Horizon retired"
source: Cassandra Heart, relayed by the Quily maintainer (2026-12-15); December 1, 2026 livestream
date: 2026-12-30
type: technical_reference
topics:
  - roadmap
  - release roadmap
  - quilibrium roadmap
  - what is next for quilibrium
  - next release
  - upcoming releases
  - 2.1.1
  - v2.1.1
  - 2.1.0.26
  - equinox
  - event horizon
  - when is equinox
  - when is event horizon
  - dawn dusk equinox event horizon
  - metavm mainnet integration
  - klearu on the network
  - balance on the network
---

# Quilibrium Release Roadmap

## Short Answer

**The current roadmap is organised by release numbers, not by named phases. The next major release, v2.1.1, brings MetaVM, Klearu and Balance to the network. Equinox and Event Horizon are no longer on the release roadmap.** Cassandra Heart said so on 2026-12-15: "it's fair to remove Equinox and Event Horizon from release roadmap. 2.1.1 is getting metavm, klearu, and balance." Older material (the docs.quilibrium.com Q Story page, 2024 and 2025 livestreams) describes a sequence Dawn, Dusk, Equinox, Event Horizon, with Equinox planned for lambda-style services and Event Horizon for machine learning. Dawn and Dusk happened; the last two names are retired as release labels. Work once grouped under them now ships in numbered releases, so do not tell anyone a feature is "waiting for Equinox" or "coming with Event Horizon", and there is no Equinox or Event Horizon date to give.

## What is in each upcoming release

| Release | What it brings | Status |
|---|---|---|
| **v2.1.0.26** | A patch of the 2.1.0 release. Recursive STARK infrastructure that makes the overall proof size on global frames much smaller, keeping proofs manageable as more shards join | Announced as the next release on the December 1, 2026 livestream. No date given |
| **v2.1.1** | **MetaVM**, **Klearu** and **Balance** on the network | Announced 2026-12-15. No date given |

What "on the network" means for each, and where each stands today:

- **MetaVM** (zero-knowledge proofs of VM execution for RISC-V, EVM and Solana BPF): the prover and verifier already work as open-source tooling. v2.1.1 is the release that integrates it into the network. See [MetaVM](MetaVM-ZK-Proof-System.md).
- **Klearu** (private machine learning over two-party computation): already shipped as an open-source toolkit developers can build and run. v2.1.1 brings it to the network. See [Klearu](Klearu.md).
- **Balance** (Quilibrium's programming language for distributed systems): the compiler and runtime are already open source. v2.1.1 brings it to the network. See [Balance](Balance-Programming-Language.md).

Separately, mainnet's dependence on archive nodes for normal operation is expected to last until v2.1.1 (see [Mainnet Status](Mainnet-Status-What-Is-Live.md)).

## What this does not change

- **Post-quantum cryptography is not waiting for any future release.** It shipped in v2.1.0.25. See [Post-Quantum Cryptography Migration](Post-Quantum-Cryptography-Migration.md).
- **The bridge re-opening and token app** are tracked in [Mainnet Status](Mainnet-Status-What-Is-Live.md). The December 15 statement did not assign them to a release. **Third-party QCL app deployment** still needed additional QClient and network support as of December 28, 2026.
- **F(x) serverless functions** run on MetaVM. Cassie showed F(x) in the December 1, 2026 Q Console dev preview. Cassie reported F(x) deployed by December 7, 2026, and the community reported testing it. [December 7 community recap](https://github.com/Quilibrium-Community/quily/blob/264fbcabc7d44bb26a40751699dc98d429a7d9b3/docs/discord/general-recap/2026-12-07.md)

*Last updated: 2026-12-30*
