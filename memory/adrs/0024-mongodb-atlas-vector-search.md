# 0024. MongoDB: Atlas Vector Search over one document per chunk

- Status: Accepted
- Date: 2026-12-03
- Deciders: Christian Torrealba
- Supersedes: —

## Context

MongoDB Atlas Local is the document-database flavor (ADR 0002). It must return the same
chunk-level results and filters as pgvector and Qdrant (ADR 0006). The data model was decided in
ADR 0005: one document per chunk, because `$vectorSearch` returns the indexed document and
`nestedRoot` would return a whole article instead of a chunk.

## Decision

**Collection and documents.** One collection, `chunks`, in the database named by the connection
string. `_id` is `chunk:<chunkId>` and the article metadata lives in a `tags` object:

```json
{
  "_id": "chunk:portal-2:gameplay:1",
  "documentId": "portal-2",
  "title": "Portal 2",
  "url": "https://en.wikipedia.org/wiki/Portal_2",
  "section": "Gameplay",
  "position": 1,
  "text": "…",
  "tags": { "genre": "Puzzle", "platform": "PC", "year": 2011, "developer": "Valve" },
  "embedding": ["…384 values"]
}
```

The prefixed `_id` is deterministic, so re-seeding replaces the same documents.

**Schema validation.** `init()` also installs a `$jsonSchema` validator on the collection
(`createCollection` when it is missing, `collMod` when it already exists), with
`validationLevel: 'strict'` and `validationAction: 'error'`. It requires every chunk field, a
`chunk:`-prefixed `_id`, a `position` of at least 1, optional typed `tags`, and an `embedding`
array of exactly 384 numbers. The check lives in the database, so a malformed write fails at the
boundary instead of being stored and failing later in a query. `tags.year` uses `bsonType: 'int'`
because the corpus stores it as int32, and the vector items accept `number` so integral values
are valid.

**Search index.** One Atlas Vector Search index, `chunk_vector`, created by `init()`:

- `embedding`: vector, 384 dimensions, `cosine`.
- `documentId`, `tags.genre`, `tags.platform`, `tags.year`, `tags.developer`: filter fields.

The collection is created first if it does not exist; an index cannot be created on a missing
namespace. `init()` then polls `listSearchIndexes()` until the index is `READY`/`queryable`,
with a 120-second timeout. Atlas Search indexes build asynchronously, so startup cannot assume
they work immediately.

**Search.** `$vectorSearch` with `numCandidates = max(topK * 10, 100)` and `limit = topK`, followed
by `$set: { score: { $meta: 'vectorSearchScore' } }` and a `$project` that drops the embedding.
Filters become an MQL document on `tags.*`, which `$vectorSearch` applies inside the index
traversal rather than as a post-filter. `rank` is the result order starting at 1.

`score` is Atlas's `vectorSearchScore`, which for cosine is `(1 + cosine similarity) / 2`. It is
store-native and not comparable with the other stores, as ADR 0006 states.

**Write visibility.** Atlas Search indexes are eventually consistent: a `$vectorSearch` issued
right after `bulkWrite()` can return nothing even though `countDocuments()` already sees the
documents. `upsert()` and `reset()` therefore poll `$vectorSearch` (using a known vector and a
`limit` equal to the expected count) until the index reflects the write, with the same 120-second
timeout. Without this wait the integration tests fail intermittently and a fresh boot can answer
with an empty index.

**Writes.** `upsert()` batches 500 `replaceOne` upserts (`ordered: false`). `reset()` uses
`deleteMany({})` instead of dropping the collection, so the search index and its filters survive;
dropping would require recreating and rebuilding the index.

**Stats.** `countDocuments()` for chunks, `distinct('documentId')` for documents, and the length of
the sample document's `embedding` for dimensions.

**Connection.** Atlas Local runs a single-node replica set, so the default URL is
`mongodb://localhost:27017/rag?directConnection=true`; compose passes the same with `mongo` as the
host.

## Consequences

- Search results are chunk-level and match pgvector and Qdrant row for row. With the fixture and
  ONNX embedders the same query returns the same chunk ids and ranks in all three stores.
- Scores are shifted relative to the other stores (`(1 + cosine) / 2` instead of cosine). The
  showcase normalizes bars within each store, so the difference is not presented as a comparison.
- Writes block until the search index catches up, which adds roughly 250 ms–2 s to a full seed.
  This is acceptable for a local demo and makes tests deterministic.
- The visibility check asks the index for the expected number of points, capped at 10,000. A corpus
  larger than that would need a different readiness signal and a new ADR.
- Replacing an existing document reindexes it; between the write and the reindex, `$vectorSearch`
  may rank it using the previous embedding. Queries that must not see stale vectors would need a
  versioned collection or a different store.
- Adding a filterable field means updating `INDEX_DEFINITION` and rebuilding the search index.
- Adding a field to `ChunkRow` also needs a matching `DOCUMENT_SCHEMA` change; otherwise valid
  writes are rejected. `init()` applies both, so a schema change ships with the adapter.
- `getDocument` sorts by `(position, _id)`; the contract does not promise document chunk order.
- Integration tests empty the collection; the next boot re-seeds it.
