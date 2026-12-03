# rag-three-ways

One retrieval-augmented generation API, three places to keep the vectors: **PostgreSQL +
pgvector**, **MongoDB Atlas Local**, and **Qdrant**. Same corpus, same chunker, same embedder,
same HTTP contract. Only the storage adapter changes.

The goal is not to crown a winner. It is to make the differences visible: how each engine models
a chunk, how filtering works, what the query looks like, and what you give up.

> **Status: complete.** The workspace, Docker shape, the core pipeline (chunker, embedder,
> extractive answer), the 48-game corpus, the HTTP API with generated OpenAPI, the animated
> showcase, all three storage adapters, and a CI pipeline that runs the contract suite against
> each store. `pnpm dev` defaults to the in-memory store (ADR 0020), so no Docker is needed;
> `STORE=postgres|mongo|qdrant pnpm dev` runs against the compose services. See
> [Roadmap](#roadmap).

## The idea

```
                   ┌──────────────────────────┐
  corpus/games.jsonl│  chunker  →  embedder    │  384d, local ONNX model
                   └────────────┬─────────────┘
                                │ same vectors
              ┌─────────────────┼─────────────────┐
              ▼                 ▼                 ▼
        PostgreSQL          MongoDB            Qdrant
        + pgvector        Atlas Local         (native)
              └─────────────────┼─────────────────┘
                                ▼
                 one HTTP API, one contract
                 STORE=postgres | mongo | qdrant
```

| Flavor | Image | Why it is here |
| --- | --- | --- |
| `postgres` | `pgvector/pgvector:pg18` | Vectors next to relational data, SQL filters, HNSW |
| `mongo` | `mongodb/mongodb-atlas-local:8.0` | Documents, `$vectorSearch`, filter fields in the index |
| `qdrant` | `qdrant/qdrant:v1.20.3` | Purpose-built vector DB, payload filters, native scoring |

## Quickstart

Requires Docker and Node 26 (`.nvmrc`).

```bash
pnpm install
pnpm dev
```

`pnpm dev` boots the API on an in-memory store seeded from the corpus, so it works without
containers. For the real stores:

```bash
docker compose up -d postgres mongo qdrant
STORE=postgres pnpm dev   # or STORE=mongo pnpm dev, STORE=qdrant pnpm dev
```

The first boot embeds the corpus and seeds the empty store; later boots reuse it.

The `mongo` service builds a compact image instead of running the official one: 1.26 GB on disk
against 2.09 GB, built once from `mongodb/mongodb-atlas-local:8.0` by dropping `mongosh`, the
dump/restore tools and the JDK build files. It keeps `mongod`, `mongot` and the Atlas runner, so
`$vectorSearch` is unchanged. See
[ADR 0025](./memory/adrs/0025-mongodb-image-weight.md) for the numbers and the alternatives
rejected. Because the runner names the replica set after the hostname, compose pins
`hostname: mongo` and keeps `/data/configdb` in a named volume; the first boot after switching
from the official image needs a fresh volume (`docker compose down -v`).

The API listens on `http://localhost:3001`. Swagger UI is at `/docs`; the spec is served at
`/openapi.json` and `/openapi.yaml`, and committed at [`docs/openapi.yaml`](./docs/openapi.yaml).

Full stack (three APIs plus the showcase):

```bash
docker compose up --build
```

| Service | URL |
| --- | --- |
| API (Postgres) | http://localhost:3001 |
| API (MongoDB) | http://localhost:3002 |
| API (Qdrant) | http://localhost:3003 |
| Showcase | http://localhost:8080 |

## Commands

```bash
pnpm dev              # API, node --watch, no build step
pnpm dev:showcase     # showcase, esbuild serve on :5173
pnpm lint             # eslint
pnpm typecheck        # tsc --noEmit in every package
pnpm test             # unit + HTTP tests, no Docker
pnpm test:int         # contract suite against the real stores
pnpm corpus           # regenerate corpus/games.jsonl and SOURCES.md from Wikipedia
pnpm openapi          # regenerate docs/openapi.yaml from the Zod schemas
pnpm build            # esbuild bundles
```

The contract suite writes to the stores it points at. Start them and wait for their healthchecks
before running it:

```bash
docker compose up -d --wait postgres mongo qdrant
pnpm test:int
```

`test:int` empties and re-seeds each store with three fixture articles, so never point it at data
you want to keep. CI uses the same command and the same healthchecks (ADR 0026).

## Layout

```
apps/api        one API, three store adapters (core is store-agnostic)
apps/showcase   one animated page, vanilla TS + Motion + SVG
corpus          snapshotted game articles (CC BY-SA 4.0) and sources
docs            architecture and generated OpenAPI spec
memory/adrs     every architecture, technology, and approach decision
```

## Decisions

Every non-trivial choice is an [ADR](./memory/adrs/README.md), including the storage matrix and
what was rejected. Start with:

- [0001 — One API, three adapters](./memory/adrs/0001-one-api-three-adapters.md)
- [0002 — Storage matrix](./memory/adrs/0002-storage-matrix.md)
- [0006 — HTTP contract and score semantics](./memory/adrs/0006-http-contract.md)
- [0012 — v1 scope](./memory/adrs/0012-v1-scope.md)

## Roadmap

- [x] Workspace, Docker shape, ADRs
- [x] Corpus snapshot (48 games, 2,258 chunks)
- [x] Pipeline: chunker, embedder, extractive answer
- [x] HTTP API and generated OpenAPI (`/docs`)
- [x] Seed: embed the corpus and load it into a store
- [x] PostgreSQL + pgvector adapter
- [x] Qdrant adapter
- [x] MongoDB adapter
- [x] Animated showcase
- [x] CI and docs polish
- [x] Repository rename to `rag-three-ways`

## License

Code: [MIT](./LICENSE). Corpus text: CC BY-SA 4.0, see [`corpus/`](./corpus).

---

### En español

Un solo API de RAG y tres formas de guardar los vectores: PostgreSQL + pgvector, MongoDB Atlas
Local y Qdrant. Mismo corpus, mismo chunker, mismo embedder, mismo contrato HTTP; solo cambia el
adaptador de almacenamiento (`STORE=postgres|mongo|qdrant`). El objetivo es comparar los motores
sin que las diferencias vengan del código de alrededor. Cada decisión está documentada como ADR en
[`memory/adrs`](./memory/adrs/README.md), en inglés, porque el repositorio es parte del portafolio.
