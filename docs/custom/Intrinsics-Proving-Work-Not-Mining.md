---
title: "Is Running a Quilibrium Node Mining? Intrinsics and Proving Work"
source: Cassandra Heart, Discord #general, 2026-12-21
date: 2026-12-21
type: faq
topics:
  - intrinsics
  - is it mining
  - node mining
  - proving work
  - meaningful work
  - what do nodes do
  - cryptographic intrinsics
  - instruction set
---

# Is Running a Quilibrium Node Mining?

## Short Answer

**Not in the Bitcoin sense.** Nodes prove cryptographic intrinsics. Cassandra Heart says "mining" was never a good word for Quilibrium's model.

## Intrinsics Are Proving Work, Not Mining

Cassandra Heart describes intrinsics as Quilibrium's equivalent of a CPU instruction set: specialized cryptographic operations that everything in the protocol decomposes into. Examples include the lattice operations behind tokens, the garbled circuits behind compute, the private set operations of the hypergraph, and the linear algebra operations planned for Klearu. New intrinsics are added when a use case needs them, and useful combinations of existing ones can enable new applications. An intrinsic is worthwhile when it is expensive to prove and cheap to verify, because the expense of proving is the meaningful work nodes perform. For this reason she says "mining" was never a good word for Quilibrium's model. (Discord, #general, December 21, 2026: https://discord.com/channels/1212446221395042335/1212446222367985726/1584700295613784226)

See also [QCL (Q Compute Language)](gap-analysis/QCL-Quilibrium-Compute-Language.md) for the built-in intrinsics available to QCL programs.

*Last updated: 2026-12-28*
