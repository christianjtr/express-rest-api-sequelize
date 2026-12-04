# Architecture

One API process, three storage engines, one contract.

## Runtime shape

```
┌───────────────────────────────────────────────────────────────┐
│ apps/api                                                      │
│                                                               │
│  http/  ── Express 5 + Zod ──────────────────────────────┐    │
│                                                           │    │
│  core/  ── search / answer / chunker / embedder ──────────┤    │
│                                                           │    │
│  stores/index.ts ── switch(STORE) ──┐                     │    │
│                                     ▼                     ▼    │
│                        ┌────────────┴────────────┐   Store port│
│                        │ postgres │ mongo │ qdrant│            │
└────────────────────────┴──────────┴───────┴───────┴────────────┘
```

`core/` depends on the `Store` interface, never on a concrete adapter. `stores/index.ts` is the
only module that knows all three exist. `http/` depends on `Store` too, so route tests run against
an in-memory fake.

## Query path

```
POST /api/v1/search { query, topK, filters }
  → http/schemas.ts          validate with Zod
  → embedder.embed(query)              same 384d vector for all stores
  → store.search({ vector, topK, filters })
      → postgres: cosine distance + SQL filters
      → mongo:    $vectorSearch + filter fields
      → qdrant:   search + payload filter
  → normalize to SearchHit[]
  → JSON { query, store, tookMs, hits: [{ rank, score, chunk }] }
```

`rank` is the only cross-store ordering signal. `score` is store-native and documented as not
comparable (ADR 0006).

## Ingest path

```
corpus/games.jsonl
  → core/chunker.ts         section heading + paragraph budget + overlap
  → embedder.embedBatch     ONNX or deterministic fixture
  → store.reset() + store.upsert(chunks)
```

The corpus is committed, so seeding is offline and reproducible. The embedder is selected with
`EMBEDDER=onnx|fixture`; CI uses the fixture.

## Showcase

`apps/showcase` is a static page built with esbuild and served by nginx in compose. It has no
framework and makes no build-time API calls: `src/api.ts` posts to `http://localhost:3001`,
`3002`, and `3003` from the browser, one request per store, with a 2.5 s timeout. A card only
accepts a response whose `store` matches its key; otherwise the caller falls back to `RECORDED`,
the committed sample, and marks the card offline. CORS is permissive for this local origin
(ADR 0021).

The tour has six chapters: the loop, chunking, embeddings, the three stores, live retrieval, and
a final system chapter. That chapter has hand-authored architecture and sequence diagrams that
mirror this document; update them together when the runtime shape or request path changes.

## The Store port

```ts
interface Store {
  init(): Promise<void>;
  reset(): Promise<void>;
  upsert(chunks: EmbeddedChunk[]): Promise<void>;
  search(query: SearchQuery): Promise<SearchHit[]>;
  getDocument(id: string): Promise<Document | null>;
  stats(): Promise<StoreStats>;
}
```

The same contract suite runs against all three adapters (ADR 0010). An adapter is done when it
passes that suite, not when its happy path works.

## Where the three differ

| Concern | PostgreSQL | MongoDB | Qdrant |
| --- | --- | --- | --- |
| Unit stored | `chunks` row + `vector(384)` | one document per chunk (ADR 0005) | point with payload |
| Filter | SQL `WHERE` | index `filter` fields | payload filter |
| Similarity | cosine distance `<=>` | `$vectorSearch` score | cosine score |
| Index | HNSW created in `init()` | Atlas Search index JSON | collection config |
| Document | group chunks by `document_id` | `documentId` query | payload scan |

## Configuration

All configuration is runtime environment; the image is flavor-blind.

| Variable | Values | Notes |
| --- | --- | --- |
| `STORE` | `memory`, `postgres`, `mongo`, `qdrant` | selects the adapter; `memory` is a dev fixture (ADR 0020) |
| `PORT` | integer | 3001 / 3002 / 3003 in compose |
| `EMBEDDER` | `onnx`, `fixture` | fixture for tests and CI |
| `DATABASE_URL` | Postgres URL | |
| `MONGO_URL` | Mongo URL | `directConnection=true` for Atlas Local |
| `QDRANT_URL` | HTTP URL | |
| `QDRANT_COLLECTION` | collection name | defaults to `chunks` |
| `CORPUS_PATH` | JSONL path | defaults to the committed corpus; the Docker image points at `/app/corpus/games.jsonl` |
| `MODEL_ID`, `MODEL_CACHE_DIR` | | ONNX model location |

See ADR 0009 for the one-image/three-services rationale. For the vocabulary, see the
[glossary](./glossary.md); for current state and risks, see the [handoff](./handoff.md).
