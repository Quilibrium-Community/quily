---
title: "Security Audits of Quilibrium's Cryptographic Protocols"
source: community
author: lamat1111 (Quilibrium Wiki)
date: 2025-02-05
type: community_analysis
topics:
  - security
  - audits
  - cryptography
  - Nekryptology
  - VDF
  - libp2p
  - wQUIL
  - ERC-20
---

> **Disclaimer**: This is community-contributed content and may not reflect official Quilibrium positions.

# Security Audits of Quilibrium's Cryptographic Protocols

Quilibrium implements advanced cryptographic systems including Triple-Ratchet, Oblivious Transfer, and Verifiable Delay Functions (VDFs) for secure computation. This document addresses whether these protocols have undergone security audits.

## Established Library Foundation

The network relies on audited, third-party libraries rather than custom cryptography:

### Nekryptology

Originally Coinbase's Kryptology library, now forked and maintained by Quilibrium. It carries a robust audit history, with detailed reports available through the Quilibrium GitHub repository. Note: the forked version may warrant fresh review.

### VDF Implementation

Derived from Chia's project with enhanced parameters and modifications to the Fiat-Shamir transform addressing known vulnerabilities. The underlying audits exist within Chia's security reviews.

### Libp2p

The peer-to-peer networking layer has undergone periodic audits over time, though specific reports are not immediately documented in Quilibrium's context.

## Timing Considerations

While individual components are well-audited, their integration into Quilibrium's MPC framework is an evolving endeavor. A comprehensive audit is deferred until the protocol stabilizes to avoid redundant expenditures on rapidly changing code.

## ERC-20 Token Contract (wQUIL)

The wrapped QUIL token contract received a successful audit. The report is publicly accessible through IPFS.

## Coppice and Triple Ratchet (December 2026)

This note was added on 2026-12-01; the rest of this document dates from 2025-02-05. As of December 1, 2026, Cassandra Heart said Coppice, released in late November 2026, replaces Triple Ratchet and the Channels SDK. The Quorum release using Coppice was not yet out as of December 1, 2026. References to Triple-Ratchet above describe the earlier design. See [Coppice Client](Coppice-Client.md) for Coppice details.

## Summary

| Component | Audit Status |
|-----------|-------------|
| Nekryptology (crypto library) | Audited (via Coinbase) |
| VDF implementation | Audited (via Chia) |
| Libp2p networking | Periodic community audits |
| wQUIL ERC-20 contract | Audited (IPFS report available) |
| Full protocol integration | Pending (deferred until stabilization) |

---
*Source: [Quilibrium Wiki](https://github.com/lamat1111/Quilibrium_Wiki) - Source last updated 2025-02-05; Coppice note added 2026-12-01*
