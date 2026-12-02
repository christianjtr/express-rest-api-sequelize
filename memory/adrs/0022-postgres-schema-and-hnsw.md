# 0022. PostgreSQL: one table, denormalized metadata, HNSW

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The Postgres flavor must return the same chunk-level results as the other stores (ADR 0001,
ADR 0006) while showing what pgvector adds to a relational database. The dataset is 48 articles,
2,258 chunks, and the only write flow in v1 is `reset()` plus `upsert()`.

## Decision

**Schema.** One `chunks` table. Article metadata is denormalized onto every row, mirroring the
MongoDB model (ADR 0005) so a search needs no join:

```sql
CREATE TABLE chunks (
  id text PRIMARY KEY,
  document_id text NOT NULL,
  title text NOT NULL,
  url text NOT NULL,
  section text NOT NULL,
  position integer NOT NULL,
  text text NOT NULL,
  genre text,
  platform text,
  year integer,
  developer text,
  embedding vector(384) NOT NULL
);

CREATE INDEX chunks_embedding_hnsw
  ON chunks USING hnsw (embedding vector_cosine_ops);
```

**Schema lifetime.** `init()` runs `CREATE EXTENSION IF NOT EXISTS vector`, `CREATE TABLE IF NOT
EXISTS`, and `CREATE INDEX IF NOT EXISTS`. There is no migration tool and no migration history.
With one table and a local-only demo, an idempotent schema is simpler than a migration pipeline.
A schema change means editing this SQL and writing a new ADR.

**Access.** The `pg` driver with parameterized SQL, not Drizzle. The raw query is the artifact
this repository is meant to show: `<=>`, `vector_cosine_ops`, `ON CONFLICT`. `drizzle-orm` and
`drizzle-kit` were installed in the scaffold but never used, so both are removed.

**Search.** Filters become `WHERE` clauses on the metadata columns, combined with `AND`. The
query orders by `embedding <=> $1::vector` and returns `1 - distance` as `score`, as required by
ADR 0006. There are no B-tree indexes on the filter columns at this size; a filtered query still
fits in memory.

**Writes.** `upsert()` sends batches of 200 rows inside one transaction, using
`ON CONFLICT (id) DO UPDATE`. Re-seeding is idempotent.

**Lifecycle.** The `Store` port gains an optional `close()` so the adapter can end its pool; the
contract suite calls it in `afterAll`.

**Compose volume.** PostgreSQL 18 images store data under `/var/lib/postgresql/<major>/docker`,
so the compose volume mounts `/var/lib/postgresql`, not `/var/lib/postgresql/data`.

## Consequences

- Search results are chunk-level and match the other stores row for row.
- Metadata is duplicated across chunks; changing an article rewrites all of its chunks.
- HNSW applies the vector order before the `WHERE` filter, so a very selective filter can return
  fewer than `topK` rows. At 2,258 chunks this does not happen in practice; a larger dataset would
  need `hnsw.iterative_scan`, B-tree indexes, or both, and a new ADR.
- `getDocument` orders chunks by `(position, id)`. Position restarts in every section, so the
  order is deterministic but not the source section order that the memory store happens to keep.
  The contract does not promise document chunk order.
- The schema fixes 384 dimensions. A different embedder needs a schema change.
- Contract integration tests truncate the table, so `pnpm test:int` wipes the dev database and
  the next boot re-seeds it.
