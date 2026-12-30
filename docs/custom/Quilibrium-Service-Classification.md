---
title: "Quilibrium Service Classification — Protocol vs Q Console vs Ecosystem"
source: Community Contribution (Issues #109, #113) + Q Console service registry + Tech Tree + quilibrium.com/ecosystem
date: 2026-12-30
type: technical_reference
topics:
  - Q services
  - Quilibrium services
  - list all Q services
  - what services does Quilibrium offer
  - Q Console services
  - QConsole
  - managed services
  - service classification
  - protocol vs service
  - AWS equivalent
  - QStorage
  - QKMS
  - QQ
  - QPing
  - Quark
  - Hypersnap
  - IAM
  - Identity and Authorization
  - MetaVM
  - Klearu
  - MegaRPC
  - Bridge
  - QNS
---

# Quilibrium Service Classification

> **This document answers "what kind of thing is it", NOT "does it work yet".** The two are independent.
>
> **Shipped and usable today:** Quorum (mobile and desktop), the Q Console services (QStorage, QKMS, Identity and Authorization, QQ, QPing), QNS, MegaRPC, Klearu and MetaVM. Quilibrium Inc. has shipped a great deal that does not depend on the token layer.
>
> **Mainnet is live** (as of 2026-11-02): the token shard-out is complete, mining rewards are being issued and QUIL transfers work. **Still to come:** re-opening **the Bridge**, token applications. Outside developers still could not deploy their own QCL apps on mainnet as of December 28, 2026. See [Mainnet Status](Mainnet-Status-What-Is-Live.md).
>
> Being listed in this document is not evidence that a thing is running, and is not evidence that it is broken either. For status, see **[Quilibrium Network Status](Mainnet-Status-What-Is-Live.md)**.

**This document is the authoritative reference for which Quilibrium things are Q Console managed services, and for which things Quilibrium Inc. actually builds and owns.** If another document in this knowledge base describes something as a "Q Console service" or as a Quilibrium product and this document disagrees, this document is correct.

> **Specifically overrides the Tech Tree on Hypersnap.** The auto-synced [Tech Tree](auto/Quilibrium-Tech-Tree.md) lists Hypersnap under Quilibrium's Protocol components. That is an upstream artifact and is **not** a statement of ownership. **Hypersnap is not a Quilibrium Inc. product** — it is an independent open-source project. Do not cite the Tech Tree as evidence that it is.

Quilibrium ships in three distinct layers. Conflating them is the single most common mistake when answering "list all Q services", because Quilibrium Inc. builds at all three layers and the marketing surface often presents them together.

| Layer | What it is | How you access it |
|---|---|---|
| **Protocol** | Capabilities built into the network itself. Not provisioned, not billed per-use, no console page. | Automatically present for anything running on Quilibrium |
| **Q Console managed services** | AWS-style managed services you provision inside a Q Console project and pay for. | console.quilibrium.com, under **Services** |
| **Ecosystem apps and tools** | Standalone applications, SDKs and sites built on Quilibrium. | Their own websites or repos |

---

## Q Console managed services (the definitive list)

These, and only these, appear under **Services** in Q Console.

| Service | Description | AWS equivalent | Status |
|---|---|---|---|
| **QStorage** | S3-compatible object storage | S3 | Active |
| **QKMS** | Key management service, MPC-native | KMS | Active |
| **Identity and Authorization** (IAM) | Identity and access management | IAM | Active |
| **QQ** | SQS-compatible message queuing | SQS | Active |
| **QPing** | SNS-compatible notifications | SNS (partial) | Active |
| **F(x)** | Serverless functions on MetaVM | Lambda | Deployed by December 7, 2026. [December 7 community recap](https://github.com/Quilibrium-Community/quily/blob/264fbcabc7d44bb26a40751699dc98d429a7d9b3/docs/discord/general-recap/2026-12-07.md) |
| **Hypersnap node hosting** | Managed hosting for a Hypersnap node. **Hosting only** — see the caveat below | (none) | Coming soon |
| **Quark** | 3D asset library and SDK | (none) | Coming soon |

**Billing** and **Docs** also appear in the Q Console sidebar, but they are account/resource entries, not services.

**Managed Hypersnap node hosting and Quark are listed in Q Console as coming soon.** Quark is a 3D asset SDK that composes the token primitive, file schemas, QStorage and RDF schema validation.

> ⚠️ **The Q Console entry does not make Hypersnap a Quilibrium product.** What Q Console will offer is *managed hosting for a Hypersnap node*, in the same way a cloud provider offers managed hosting for third-party open-source software. **Hypersnap itself is not built, owned or controlled by Quilibrium Inc.** It is an independent open-source project maintained by a group of roughly 15 contributors, only one of whom (Cassandra Heart) is from Q. Do **not** list Hypersnap when asked "what products/services does Quilibrium offer". See [Quilibrium, Hypersnap, $QUIL and $SNAP](Quilibrium-Hypersnap-QUIL-SNAP-Relationship.md).

### Announced but not yet in Q Console

| Service | AWS equivalent | Status |
|---|---|---|
| **Relational** | RDS / Keyspaces / DynamoDB / Redis | In development. As of December 1, 2026, it is in the QConsole dev preview with MySQL first and not yet publicly released (see the dev preview section below) |
| **QName** | Route 53 | Tracked as shipped in the Tech Tree. See the QNS note below |
| API Gateway, ElastiCache, and ~200 further entries | various | Planned, mostly under internal codenames |

---

## QConsole dev preview (December 1, 2026 livestream)

As of December 1, 2026, Cassandra Heart showed a dev preview of QConsole listing more services than the active list above. This section describes what was shown in that preview.

**F(x) (the Lambda-like service).** Cassie reported F(x) deployed by December 7, 2026, and the community reported testing it, as recorded in the [December 7 community recap](https://github.com/Quilibrium-Community/quily/blob/264fbcabc7d44bb26a40751699dc98d429a7d9b3/docs/discord/general-recap/2026-12-07.md). It follows the closest API compatibility to AWS Lambda that the team can provide, and it runs on MetaVM. The dev preview supports a Python 3.12 runtime, a Node.js 24 runtime and custom Linux images. Functions run on RISC-V (via MetaVM), so developers building for other architectures need to retarget. A function can be created by uploading JavaScript, a Python script or a custom image, or with the built-in code editor. It supports environment variables, an allowlist of outbound hosts (an asterisk allows the broader web) and warm instances that stay hot while they keep receiving calls.

**Relational.** It is the SQL database service. As of December 1, 2026, the dev preview supported MySQL first, with Postgres and Amazon Keyspaces, Apache Cassandra and ScyllaDB support to follow. It is a shim over the hypergraph rather than a real SQL instance: creating a database means naming it and choosing an instance size, and the database is available immediately. As of December 1, 2026, Cassandra Heart expected the release to come somewhat later than F(x) because she wanted to smooth out a few edge cases.

**QClient and MegaRPC in QConsole.** QClient is coming into QConsole, with a wallet, reward claims, prover allocations, keys and aliases, hypergraph deploy and compute options, messaging and a node RPC setting. As of December 1, 2026, QClient in QConsole was connected to devnet only. MegaRPC is also coming into QConsole. QClient in QConsole and MegaRPC were planned for the week of December 1, 2026.

**Hypersnap panel.** QConsole's Hypersnap tab previously only said "coming soon". As of December 1, 2026, it shows network statistics for the Hypersnap network: total users, daily active users and a seven-day average, grouped by UTC day, with a look-back of up to six months or custom time frames. This does not change the classification above: Hypersnap remains an independent open-source project.

---

## Protocol layer

These are **not** Q Console services. They are part of the network, and the official ecosystem page describes each as *"a core piece of Quilibrium, built into the network itself"*.

| Component | What it is | Status |
|---|---|---|
| **MetaVM** | Zero-knowledge proof system for VM execution, covering RISC-V, EVM and Solana BPF. The foundation for F(x) and planned raw compute workloads. | In development. Prover and verifier work today, network integration is planned for v2.1.1 |
| **Klearu** | End-to-end encrypted ML inference via two-party computation. Open source, runs today as a library and a browser demo. | In development for mainnet. Native network integration planned for a future protocol upgrade |
| **Bridge** | QUIL to wQUIL cross-chain bridging with Ethereum, using an in-network Ethereum execution node plus an MPC signer. | **Not open yet.** It was up previously and was taken down; it is expected back after the network has stabilised, with transfers in both directions from the start. The bridge page at `quilibrium.com/bridge` had not been published as of 2026-11-02. See [Mainnet Status](Mainnet-Status-What-Is-Live.md) |
| **Dispatch Queue** | Ordered message dispatch between participants. The primitive QPing and QQ are built on. | Shipped |
| **EVM Shard** | EVM-compatible app shard supporting rollup follower mode or raw EVM execution. | In development |
| **Streaming data primitives** | Video and audio streaming primitives for calls. | Planned, arriving with a future protocol upgrade |

Alongside these sit the cryptographic primitives (commitments, KZG, VRF/VDF helpers, signatures, hashing, KDF, AEAD, Ristretto group operations and others), all shipped, and none of them services.

---

## Ecosystem apps and tools

These apps and tools have their own sites. For a broader community directory covering hosted sites, integrations and related projects, see [InfoQuil (QIndex)](https://www.infoquil.com/).

| Project | What it is | Built by |
|---|---|---|
| **Quorum** | The encrypted messenger and its wallet. A consumer product, not a Q Console service. | Quilibrium Inc. |
| **QNS** (Quilibrium Names Service) | One-time-purchase names: `@yourname` on Quorum and the `yourname.q` namespace. Registry, marketplace and auctions at names.quilibrium.com. | Quilibrium Inc. |
| **MegaRPC** | ORAM-based privacy-preserving RPC for Ethereum and Solana. Live in production, powering Quorum Mobile's wallet and QNS's backend. | Quilibrium Inc. |
| **Klearu demo** | Browser demo of private inference. | Quilibrium Inc. |
| **Hypersnap** | A fork of Farcaster's Snapchain, running as an alt-fee-basis shard on Quilibrium. A separate protocol that runs *on* Q, not a capability *of* Q. | **Not Quilibrium Inc.** An independent open-source group of ~15 contributors, only one of whom (Cassie) is from Q |
| Quilscan, Quilibrium Dashboard and others | Community-built tools. | Community |

**On MegaRPC specifically:** it has been described in livestreams as "a managed service being exposed on Q Console", and Q Console access for external teams wanting API keys has been discussed since March 2026. That access has not landed: MegaRPC is not in the Q Console service registry. Treat it as an announced Quilibrium-operated service that was not yet publicly available as of December 1, 2026, and is not currently a Q Console managed service. As of December 1, 2026, Cassandra Heart said MegaRPC was coming into QConsole, planned for the week of December 1, 2026, and it was not yet publicly available.

**On QNS vs QName:** the Tech Tree tracks a Route 53 equivalent called **QName** under Web Services, marked shipped. The user-facing product is **QNS**, a web app at names.quilibrium.com with its own API and multi-chain wallet payment flow, backed by network-level naming. QNS is **not accessible through Q Console**. When asked, describe QNS as the naming service and its website, and do not list it under Q Console services.

---

## Commonly misclassified: quick reference

| Thing | Is it a Q Console managed service? | What it actually is |
|---|---|---|
| QStorage, QKMS, QQ, QPing, Identity/Authorization, F(x) | **Yes**, active | Managed services |
| **Quark** | **Yes**, listed as coming soon | An SDK surfaced as a console service |
| **Hypersnap** | **No** — and it is not a Quilibrium product at all | An independent open-source protocol (~15 contributors, one from Q) running as a shard on Quilibrium. Q Console will offer *managed hosting* for a Hypersnap node, which is a Q service; the protocol is not Q's. Never list it as a Quilibrium product or service |
| **MetaVM** | **No** | Protocol layer. Foundation for F(x) |
| **Klearu** | **No** | Protocol layer. Available on the network as a library, not a managed service |
| **Bridge** | **No** | Protocol layer. Used at quilibrium.com/bridge or via `qclient` |
| **MegaRPC** | **No** | Quilibrium-operated service, not yet publicly released as of December 1, 2026, accessed outside Q Console |
| **Streaming data primitives** | **No** | Planned protocol primitives, not a service |
| **QNS** | **No** | Ecosystem app at names.quilibrium.com |
| **Quorum** | **No** | Consumer product |

### The test to apply

Ask: *can you provision it inside a Q Console project and get billed for usage?* If yes, it is a Q Console managed service. If it is simply present because you are on Quilibrium, it is protocol. If it has its own website and sign-up, it is an ecosystem app.

Being built by Quilibrium Inc. does not make something a Q Console service, and neither does being AWS-comparable.

And the reverse also holds: **appearing in Q Console does not make something a Quilibrium product.** Hypersnap is the one case where this matters today.

---

## Sources

- **Q Console service registry** — the `serviceRegistry` in the Q Console application, which drives the Services sidebar. This is the ground truth for what is in the console. Snapshot read 2026-08-12 against the Q Console repository at its 2026-06-04 state.
- **[Quilibrium Tech Tree](https://qstorage.quilibrium.com/techtree/index.html)** — separates Protocol, Cryptography, Consumer and Web Services. Synced weekly into `docs/custom/auto/Quilibrium-Tech-Tree.md`.
- **[quilibrium.com/ecosystem](https://quilibrium.com/ecosystem)** — each project carries a "Relation to the network" field distinguishing "Quilibrium Protocol" from "Built on Quilibrium". Synced into `docs/custom/auto/ecosystem/`.
- Community correction, GitHub issue #109.
- Community correction, GitHub issue #113 — Hypersnap is an independent open-source project, not a Quilibrium Inc. product.

---

*Last updated: 2026-12-30*
