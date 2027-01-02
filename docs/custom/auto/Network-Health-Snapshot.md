---
title: "Quilibrium Network Health Snapshot — January 2, 2027"
source: Quilibrium Explorer API (automated daily)
date: 2027-01-02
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

**Date:** January 2, 2027
**Data source:** Quilibrium Explorer API (live data as of 2027-01-02)

## Overview

| Metric | Value |
|---|---|
| World Size | 81.54 GB |
| Total Shards | 314 |
| Peers | 138 |
| Total Workers | 6,412 |

## Shard Health

| Status | Count | Percentage |
|---|---|---|
| Healthy (6+ active provers) | 313 | 99.7% |
| Warning (3–5 active provers) | 0 | 0.0% |
| Halt Risk (1–2 active provers) | 1 | 0.3% |
| Unassigned (0 active provers) | 0 | 0.0% |

A shard is considered "healthy" when it has 6 or more active provers. Explorer counts unassigned shards separately from shards with active provers that are at risk of halting.

## Ring Distribution

| Ring | Provers per Shard | Shards |
|---|---|---|
| Ring 0 | 1–7 | 1 |
| Ring 1 | 8–15 | 118 |
| Ring 2 | 16–23 | 194 |
| Ring 3+ | 24+ | 1 |
| Unassigned | 0 | 0 |

## Worker Activity

| Status | Count |
|---|---|
| Active | 5,022 |
| Joining | 1,390 |
| Leaving | 129 |
| Rejected | 0 |

## Summary

As of January 2, 2027, the Quilibrium network has 314 total shards. Of these, 313 (99.7%) are healthy, 0 (0.0%) need more coverage, and 1 (0.3%) are at halt risk. The network has 138 peers and 6,412 total workers.

This snapshot is updated daily from the Quilibrium Explorer API.
