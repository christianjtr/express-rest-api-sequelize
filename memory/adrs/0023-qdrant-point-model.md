# 0023. Qdrant: one point per chunk, UUID v5 ids, payload indexes

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

Qdrant is the purpose-built vector engine in the matrix (ADR 0002). It must return the same
chunk-level results and filters as pgvector (ADR 0006), but its data model differs in one
important way: point ids are unsigned 64-bit integers or UUIDs, not arbitrary strings. Chunk ids
look like `portal-2:gameplay:1`, so they cannot be point ids directly.

## Decision

**Point identity.** Map every chunk id to a UUID v5 using the RFC 4122 DNS namespace and SHA-1.
The mapping is deterministic, so re-seeding overwrites the same point instead of creating a
duplicate, and the original readable id travels in the payload. Random UUIDs and numeric hashes
were rejected: random ids break idempotent upserts, and hashes can collide.

**Collection.** One collection named by `QDRANT_COLLECTION` (default `chunks`), one unnamed
384-dimensional vector with `Cosine` distance. Payload indexes: `documentId`, `genre`, `platform`,
and `developer` as `keyword`, `year` as `integer`.

**Payload.** Flat, one point per chunk:

```json
{
  "id": "portal-2:gameplay:1",
  "documentId": "portal-2",
  "title": "Portal 2",
  "url": "https://en.wikipedia.org/wiki/Portal_2",
  "section": "Gameplay",
  "position": 1,
  "text": "…",
  "genre": "Puzzle",
  "platform": "PC",
  "year": 2011,
  "developer": "Valve"
}
```

Article metadata is denormalized onto every point, like the other stores. Missing metadata keys
are omitted rather than stored as `null`.

**Search.** `client.query()` (the current API, not the deprecated `search` method) with the vector,
`limit`, `filter`, `with_payload: true`, and `with_vector: false`. `rank` is the response order
starting at 1; `score` is Qdrant's cosine similarity, which has the same direction as pgvector's
`1 - distance` but remains store-native per ADR 0006.

**Writes.** `upsert()` sends batches of 200 points with `wait: true`. `reset()` deletes and
recreates the collection, which also recreates the payload indexes, then the shared seed loads
the corpus.

**Stats.** `count(exact)` for chunks, `facet` on the indexed `documentId` for distinct documents,
and the vector size from the collection configuration. The facet limit is 1,000 documents; the
corpus has 48.

**Compose readiness.** The Qdrant image has no `curl` or `wget`, so the compose healthcheck uses
bash's `/dev/tcp` to send a minimal `GET /readyz` and greps for `all shards are ready`.

## Consequences

- Search results are chunk-level and match pgvector row for row; the same fixture query returns
  the same ids and scores in both stores.
- Payload field names are flat, unlike the MongoDB `tags` object (ADR 0005). Each adapter maps its
  own representation to the shared `Chunk` shape.
- `getDocument` scrolls with a filter and sorts by `(position, id)` in application code. The
  contract does not promise document chunk order.
- `documents` is capped by the facet limit of 1,000; a larger corpus needs paging or a separate
  count and a new ADR.
- Changing the vector size means recreating the collection.
- Contract integration tests delete and recreate the collection; the next boot re-seeds it.
