---
title: "Quilibrium Network Health Snapshot — December 25, 2026"
source: Quilibrium Explorer API (automated daily)
date: 2026-12-25
type: network_status
topics:
  - network health
  - network status
  - shard health
  - peers
  - workers
  - stats
  - current status
  - latest update
  - network update
---

# Quilibrium Network Health Snapshot

**Date:** December 25, 2026
**Data source:** Quilibrium Explorer API (live data as of 2026-12-25)

## Overview

| Metric | Value |
|---|---|
| World Size | 81.52 GB |
| Total Shards | 165 |
| Peers | 113 |
| Total Workers | 3,359 |

## Shard Health

| Status | Count | Percentage |
|---|---|---|
| Healthy (6+ active provers) | 165 | 100.0% |
| Warning (3–5 active provers) | 0 | 0.0% |
| Halt Risk (1–2 active provers) | 0 | 0.0% |
| Unassigned (0 active provers) | 0 | 0.0% |

A shard is considered "healthy" when it has 6 or more active provers. Explorer counts unassigned shards separately from shards with active provers that are at risk of halting.

## Ring Distribution

| Ring | Provers per Shard | Shards |
|---|---|---|
| Ring 0 | 1–7 | 0 |
| Ring 1 | 8–15 | 10 |
| Ring 2 | 16–23 | 133 |
| Ring 3+ | 24+ | 22 |
| Unassigned | 0 | 0 |

## Worker Activity

| Status | Count |
|---|---|
| Active | 3,286 |
| Joining | 73 |
| Leaving | 42 |
| Rejected | 0 |

## Summary

As of December 25, 2026, the Quilibrium network has 165 total shards. Of these, 165 (100.0%) are healthy, 0 (0.0%) need more coverage, and 0 (0.0%) are at halt risk. The network has 113 peers and 3,359 total workers.

This snapshot is updated daily from the Quilibrium Explorer API.
