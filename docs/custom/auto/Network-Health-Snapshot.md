---
title: "Quilibrium Network Health Snapshot — November 30, 2026"
source: Quilibrium Explorer API (automated daily)
date: 2026-11-30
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

**Date:** November 30, 2026
**Data source:** Quilibrium Explorer API (live data as of 2026-11-30)

## Overview

| Metric | Value |
|---|---|
| World Size | 81.29 GB |
| Total Shards | 165 |
| Peers | 123 |
| Total Workers | 3,816 |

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
| Ring 0 | 1–7 | 0 |
| Ring 1 | 8–15 | 14 |
| Ring 2 | 16–23 | 114 |
| Ring 3+ | 24+ | 37 |
| Unassigned | 0 | 0 |

## Worker Activity

| Status | Count |
|---|---|
| Active | 3,315 |
| Joining | 501 |
| Leaving | 95 |
| Rejected | 0 |

## Summary

As of November 30, 2026, the Quilibrium network has 165 total shards. Of these, 165 (100.0%) are healthy, 0 (0.0%) need more coverage, and 0 (0.0%) are at halt risk. The network has 123 peers and 3,816 total workers.

This snapshot is updated daily from the Quilibrium Explorer API.
