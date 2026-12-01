# 0018. Extractive answer selects top chunks and matching sentences

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: ADR 0007 (selection rule only)

## Context

ADR 0007 described the extractive answer as "top chunks above a similarity threshold". ADR 0006
then established that `score` is store-native and not comparable: pgvector exposes a distance,
Qdrant and Atlas expose scores with different ranges. A fixed threshold would behave differently
in each flavor, which is exactly what this repository tries to avoid.

## Decision

The answer pipeline is deterministic and threshold-free:

1. Take the top `maxChunks` hits (default 3).
2. Split their text into sentences.
3. Score each sentence by the number of query tokens it contains.
4. Keep the best `maxSentences` (default 4).
5. Re-sort the kept sentences by hit rank and position so the answer reads in source order.
6. Emit one citation per used chunk, with the chunk's rank.

When nothing overlaps the query, the first sentences of the top chunk are used, so the endpoint
still answers instead of returning an empty string.

## Consequences

- The answer behaves identically across the three stores for the same hits.
- Sentence selection is lexical, not semantic; a paraphrase with no shared tokens scores zero.
  Retrieval, not the answer assembly, is responsible for semantic matching.
- Defaults (3 chunks, 4 sentences) are constants in `core/answer.ts`, not configuration. Changing
  them is an approach change and needs a new ADR.
- The rest of ADR 0007 (no LLM in v1, citations, reproducibility) still stands.
