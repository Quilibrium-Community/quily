---
title: "MegaRPC: Privacy-Preserving RPC Service"
source: livestream + discord
author: Cassandra Heart
date: 2026-12-14
type: technical_reference
topics:
  - MegaRPC
  - RPC
  - privacy
  - ORAM
  - oblivious RAM
  - PIR
  - private information retrieval
  - Ethereum RPC
  - Solana RPC
  - wallet privacy
  - IP address
  - metadata leakage
  - Alchemy alternative
  - Infura alternative
  - Q Console
  - not a Q Console service
  - service classification
  - private RPC
  - censorship resistance
---

# MegaRPC: Privacy-Preserving RPC Service

## Availability

MegaRPC is Quilibrium's privacy-preserving blockchain indexing and query service. In March 2026, Cassandra Heart reported that an instance was running, Quorum Mobile was already using it and the Quilibrium Name Service (QNS) had switched to it. The April update described MegaRPC as released and said developer access through Q Console would open later. These reports describe earlier operation and integrations. As of the November 21, 2026 roadmap, the broader public launch for wallets and developers, an SDK shim and Q Console integration were still upcoming. [March State of the Union](https://x.com/QuilibriumInc/status/2038497013600563487). [November roadmap livestream](https://www.youtube.com/watch?v=OppCHV3tsHw)

The November update says QNS depends on MegaRPC. Quorum Mobile and QNS web call the QNS API. That client integration leaves the current MegaRPC routing behind QNS and the coverage of individual wallet operations unconfirmed. [Quorum Mobile QNS client](https://github.com/QuilibriumNetwork/quorum-mobile/blob/d70c7cf/services/api/qnsClient.ts)

The MegaRPC source became public on December 7, 2026 UTC. Public RPC endpoint access, indexing readiness, and the opening of the bidirectional QUIL/wQUIL bridge each require separate confirmation. [Initial public MegaRPC commit](https://github.com/QuilibriumNetwork/megarpc/commit/ad36379ac9e1a62d6385b15fbae00e15c4b5e073)

## How MegaRPC queries work

A direct request to a conventional RPC can expose both a wallet address and the requesting IP address. The December 1, 2026 presentation described a design using oblivious RAM (ORAM) and a planned compatibility shim. The public `@megarpc/private` client at revision `5fc6eb7` uses private information retrieval (PIR) for supported queries. The repository documents the client implementation. Public availability of the managed endpoint remains unconfirmed. [Private client README at 5fc6eb7](https://github.com/QuilibriumNetwork/megarpc/blob/5fc6eb7a7d3ef8cb6e1becaa29cf41dbaf3bcf05/packages/megarpc-private/README.md)

At `5fc6eb7`, the PIR path covers supported balance, nonce and token holdings queries. The server sees the address bucket but cannot identify the queried address within it through the PIR lookup. Holdings include token names, symbols and decimals plus NFT `tokenUri` values, so displaying those fields needs no second MegaRPC request. Loading the content at a `tokenUri` is a separate fetch. The content host can learn which item was requested even over anonymous transport. [Private client README at 5fc6eb7](https://github.com/QuilibriumNetwork/megarpc/blob/5fc6eb7a7d3ef8cb6e1becaa29cf41dbaf3bcf05/packages/megarpc-private/README.md)

At `5fc6eb7`, request unlinkability assumes anonymous transport such as Quilibrium onion routing. Direct HTTP is a local testing option that exposes connection metadata. Unsupported private operations such as gas estimates, transaction sends, receipts and logs are sent in the clear with anonymous tokens. Holdings beyond the private table's capacity can also be requested in the clear. [Private client README at 5fc6eb7](https://github.com/QuilibriumNetwork/megarpc/blob/5fc6eb7a7d3ef8cb6e1becaa29cf41dbaf3bcf05/packages/megarpc-private/README.md)

## Planned public launch networks

The March announcement discussed Ethereum and Solana. The November public launch plan includes Quilibrium mainnet, most standard EVM chains, Bitcoin, Solana, Bittensor and Kaspa. The list describes planned launch coverage. Current public endpoints and per-network method support remain unconfirmed. The November 21, 2026 roadmap described the bidirectional QUIL/wQUIL bridge opening as independent of the MegaRPC release. That statement is superseded: as of December 1, 2026, the maintainers confirmed that the QUIL/wQUIL bridge does depend on MegaRPC. Cassandra Heart also said in the December 1 livestream that a few services, including the bridge, depend on MegaRPC's release.

## December 1, 2026 update

As of December 1, 2026, MegaRPC was not yet publicly available. Cassandra Heart said it was coming that week, and the maintainers described the expected release as within days. Many people were waiting for it because some services depend on it.

**Alchemy-style projects.** She said MegaRPC follows the pattern of Alchemy. A developer adds the SDK wherever the app interacts with RPCs today, plugs in familiar values and queries it like any other RPC, while the shim reorients the calls behind the scenes. When creating a project, the developer chooses which networks to use (she named Quilibrium, Solana, Bitcoin, Bittensor, Kaspa and Ethereum, among many other chains), specifies allowed origins and a project name, and receives an API key.

**ORAM design as presented on December 1.** The presentation described a multi-chain indexer and a shim that would translate supported RPC calls into ORAM queries. The public `@megarpc/private` client at revision `5fc6eb7` documents PIR for supported queries. [Private client README at 5fc6eb7](https://github.com/QuilibriumNetwork/megarpc/blob/5fc6eb7a7d3ef8cb6e1becaa29cf41dbaf3bcf05/packages/megarpc-private/README.md)

**Proxied calls.** Many applications route RPC calls through their own backend proxy so that the Alchemy or Infura key is not exposed to the app. She said MegaRPC supports proxied calls too: the ORAM query and the API keys can be forwarded through such a proxy to MegaRPC.

**QConsole.** As of December 1, 2026, MegaRPC and QClient in QConsole were planned for that week, and QClient in QConsole was connected only to devnet. See [Quilibrium Service Classification](Quilibrium-Service-Classification.md).

*Last updated: 2026-12-14*
