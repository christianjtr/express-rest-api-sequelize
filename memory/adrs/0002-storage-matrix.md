# 0002. Storage matrix: pgvector, Atlas Local, Qdrant

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

All three stores must run locally with Docker on an arm64 Mac, need no cloud account, and offer
credible vector search with metadata filtering. The three should represent genuinely different
data models: a relational extension, a document database with a search engine, and a purpose-built
vector database.

## Decision

| Flavor | Image | Model |
| --- | --- | --- |
| `postgres` | `pgvector/pgvector:pg18` | PostgreSQL 18 + pgvector 0.8.x |
| `mongo` | `mongodb/mongodb-atlas-local:8.0` | MongoDB 8.0 + Atlas Search/Vector Search |
| `qdrant` | `qdrant/qdrant:v1.20.3` | Purpose-built vector database |

Versions are pinned explicitly; `latest` is never used.

Rejected:

- **MongoDB Community 8.3 + `mongot`** — requires a second container, a replica set, a
  `searchCoordinator` user, and two configuration surfaces. Atlas Local ships the same search
  engine in one container, so the educational value is identical at a fraction of the setup cost.
  Atlas Local is a local Docker image, not Atlas cloud.
- **Couchbase** — vector indexing is an Enterprise feature, and the image footprint is large.
- **Chroma** — the JavaScript client is REST-only, and its filtering and hybrid capabilities are
  thinner than the three chosen stores.

## Consequences

- Pulling all three images costs roughly 0.9 GB of disk and 4–6 GB of RAM while running.
- Atlas Local takes 30–90 seconds to become healthy, and its search index needs additional time
  before it accepts queries. Integration tests must poll with a timeout instead of assuming
  immediate readiness.
- Qdrant 1.20 and Atlas Local 8.0 expose full-text and hybrid primitives that v1 does not use yet
  (ADR 0012). They remain available for v1.1.
