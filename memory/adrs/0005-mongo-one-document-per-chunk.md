# 0005. MongoDB: one document per chunk

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The obvious MongoDB model stores an article once, embedding its chunks in an array. That mirrors
how a relational database would be used poorly, but it breaks on `$vectorSearch`.

Atlas `$vectorSearch` returns the matching document, and `nestedRoot` returns the parent document,
not the nested chunk. With embedded chunks, the search response would contain an entire article
and the ranking would have to be re-derived in application code. That is exactly the chunk-level
parity the comparison needs, and it would silently differ from pgvector and Qdrant.

## Decision

Store **one document per chunk**:

```json
{
  "_id": "chunk:portal-2:gameplay:3",
  "documentId": "portal-2",
  "title": "Portal 2",
  "url": "https://en.wikipedia.org/wiki/Portal_2",
  "section": "Gameplay",
  "position": 3,
  "text": "…",
  "tags": { "genre": "Puzzle", "platform": "PC", "year": 2011, "developer": "Valve" },
  "embedding": [0.01, -0.02, "…384 values"]
}
```

Article metadata is denormalized onto every chunk so a search needs no `$lookup`. The vector index
declares `tags.genre`, `tags.platform`, `tags.year`, and `tags.developer` as filter fields. The
document endpoint reassembles an article by `documentId`.

## Consequences

- Search results are chunk-level and directly comparable with the other two stores.
- Metadata is duplicated across chunks. At 400–600 chunks this is irrelevant, and update flows are
  limited to `reset()` plus `upsert()` in v1.
- Changing an article's metadata means rewriting all of its chunks; a future normalised model
  would need a new ADR.
- `_id` is a deterministic string, so re-seeding is idempotent.
