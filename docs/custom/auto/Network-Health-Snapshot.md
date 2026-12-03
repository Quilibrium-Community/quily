---
title: "Quilibrium Network Health Snapshot — December 3, 2026"
source: Quilibrium Explorer API (automated daily)
date: 2026-12-03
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

**Date:** December 3, 2026
**Data source:** Quilibrium Explorer API (live data as of 2026-12-03)

## Overview

| Metric | Value |
|---|---|
| World Size | 81.35 GB |
| Total Shards | 165 |
| Peers | 125 |
| Total Workers | 3,382 |

## Shard Health

| Status | Count | Percentage |
|---|---|---|
| Healthy (6+ active provers) | 165 | 100.0% |
| Warning (3–5 active provers) | 0 | 0.0% |
| Halt Risk (<3 active provers) | 0 | 0.0% |

A shard is considered "healthy" when it has 6 or more active provers. Shards with fewer than 3 provers are at risk of halting. The network becomes fully activated when all shards move out of the "halt risk" category.

## Ring Distribution

| Ring | Provers per Shard | Shards |
|---|---|---|
| Ring 0 | 1–7 | 1 |
| Ring 1 | 8–15 | 9 |
| Ring 2 | 16–23 | 125 |
| Ring 3+ | 24+ | 30 |
| Unassigned | 0 | 0 |

## Worker Activity

| Status | Count |
|---|---|
| Active | 3,323 |
| Joining | 59 |
| Leaving | 97 |
| Rejected | 0 |

## Summary

As of December 3, 2026, the Quilibrium network has 165 total shards. Of these, 165 (100.0%) are healthy, 0 (0.0%) need more coverage, and 0 (0.0%) are at halt risk. The network has 125 peers and 3,382 total workers.

This snapshot is updated daily from the Quilibrium Explorer API.
