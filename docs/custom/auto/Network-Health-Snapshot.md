---
title: "Quilibrium Network Health Snapshot — December 21, 2026"
source: Quilibrium Explorer API (automated daily)
date: 2026-12-21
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

**Date:** December 21, 2026
**Data source:** Quilibrium Explorer API (live data as of 2026-12-21)

## Overview

| Metric | Value |
|---|---|
| World Size | 81.50 GB |
| Total Shards | 165 |
| Peers | 111 |
| Total Workers | 3,214 |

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
| Ring 1 | 8–15 | 22 |
| Ring 2 | 16–23 | 132 |
| Ring 3+ | 24+ | 11 |
| Unassigned | 0 | 0 |

## Worker Activity

| Status | Count |
|---|---|
| Active | 3,140 |
| Joining | 74 |
| Leaving | 68 |
| Rejected | 0 |

## Summary

As of December 21, 2026, the Quilibrium network has 165 total shards. Of these, 165 (100.0%) are healthy, 0 (0.0%) need more coverage, and 0 (0.0%) are at halt risk. The network has 111 peers and 3,214 total workers.

This snapshot is updated daily from the Quilibrium Explorer API.
