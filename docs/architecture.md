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
      → postgres: cosine distance + SQL filters + join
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
| Index | HNSW built in SQL migration | Atlas Search index JSON | collection config |
| Document | join articles and chunks | `documentId` query | payload scan |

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
| `MODEL_ID`, `MODEL_CACHE_DIR` | | ONNX model location |

See ADR 0009 for the one-image/three-services rationale.
