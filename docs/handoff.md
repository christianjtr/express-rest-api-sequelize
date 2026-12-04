# Handoff

Current state, known limits, risks, and the next sensible steps for `rag-three-ways`.

## Snapshot

| Item | State |
| --- | --- |
| Baseline | `main` at `f1af7af` (2026-12-04); this handoff lands in the seed batching PR |
| Status | v1 complete |
| CI | Green on PR #9 and on the push to `main` |
| Runtime | Node 26 (`.nvmrc`), pnpm 12.25.1 |
| Corpus | 48 articles, 2,258 chunks, 384 dimensions |
| Tests | 58 default (49 API unit/HTTP + 9 showcase), 40 contract |
| Coverage | 89% lines on the unit-testable surface (ADR 0027) |
| Images | `api` 1.46 GB, `mongo` 1.26 GB, `showcase` 103 MB |
| Stores | PostgreSQL 18 + pgvector, Atlas Local 8.0 derivative, Qdrant 1.20.3 |

## What is done

- [x] pnpm workspace, multi-stage Dockerfile, compose stack, ADR process
- [x] 48-game corpus with sources and license
- [x] Shared chunker, embedder, extractive answer, and HTTP contract
- [x] Express 5 + Zod API with generated OpenAPI and Swagger UI
- [x] Seeding that embeds the corpus in bounded batches and loads an empty store
- [x] PostgreSQL + pgvector adapter
- [x] Qdrant adapter
- [x] MongoDB Atlas Local adapter with `$jsonSchema` validation
- [x] Compact MongoDB image (ADR 0025)
- [x] Illustrated showcase with architecture and sequence diagrams, querying the three APIs side by side
- [x] CI that runs lint, typecheck, tests, build, OpenAPI drift, contract tests, and image builds
- [x] Repository rename to `rag-three-ways` and default branch `main`

## Verify in 10 minutes

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm openapi && git diff --exit-code docs/openapi.yaml
```

For the real stores:

```bash
docker compose up -d --wait postgres mongo qdrant
pnpm test:int
docker compose down
```

`pnpm test:int` empties and re-seeds the stores it points at. Never run it against data you want
to keep. The fixture embedder keeps the suite offline and deterministic.

## How to use it

- Run it: [README](../README.md).
- Explore the HTTP contract: Swagger UI at `http://localhost:3001/docs`, or the committed
  [`openapi.yaml`](./openapi.yaml).
- Understand the shape: [architecture](./architecture.md).
- Look up a term: [glossary](./glossary.md).

Minimal request:

```bash
curl -s localhost:3001/api/v1/search \
  -H 'content-type: application/json' \
  -d '{"query":"Which Valve games are first-person shooters?","topK":3,"filters":{"developer":"Valve"}}'
```

## Architecture and code map

| Change | Start here |
| --- | --- |
| Chunking, embedding, answer selection | `apps/api/src/core/` |
| HTTP routes, schemas, errors | `apps/api/src/http/` |
| A store adapter | `apps/api/src/stores/`, `apps/api/test/contract/` |
| Seed and corpus loading | `apps/api/src/seed.ts`, `apps/api/src/corpus.ts`, `corpus/` |
| Docker and compose | `Dockerfile`, `compose.yaml`, `docker/mongo/` |
| Showcase | `apps/showcase/src/` |
| CI | `.github/workflows/ci.yml`, ADR 0026 |

The rule that keeps the comparison honest: `core/` depends on the `Store` port, never on a
concrete adapter. `stores/index.ts` is the only module that knows all three exist. A new adapter
is done when the shared contract suite passes, not when its happy path works.

## Decisions

Read these first:

1. [0001](../memory/adrs/0001-one-api-three-adapters.md) — one API, three adapters.
2. [0002](../memory/adrs/0002-storage-matrix.md) — why these three stores.
3. [0004](../memory/adrs/0004-shared-pipeline.md) — one chunker and one embedder.
4. [0006](../memory/adrs/0006-http-contract.md) — contract and score semantics.
5. [0009](../memory/adrs/0009-one-image-three-services.md) — one image, three services.
6. [0012](../memory/adrs/0012-v1-scope.md) — v1 scope and deferred work.
7. [0020](../memory/adrs/0020-memory-store-for-development.md) — the memory store.
8. [0022](../memory/adrs/0022-postgres-schema-and-hnsw.md), [0023](../memory/adrs/0023-qdrant-point-model.md), [0024](../memory/adrs/0024-mongodb-atlas-vector-search.md) — the three store models.
9. [0025](../memory/adrs/0025-mongodb-image-weight.md) — the compact MongoDB image.
10. [0026](../memory/adrs/0026-ci-three-store-contract.md) — the CI contract job.
11. [0027](../memory/adrs/0027-coverage-scope.md) — what coverage measures.

ADR 0003 is superseded by 0019; ADR 0007 is superseded by 0018. The index has the full status.

## Limitations

These are deliberate v1 choices, not bugs. See ADR 0012.

**Product**

- Local-only: no authentication, no multi-tenant model, no hosted deployment.
- No ingestion API. The corpus is fixed and the demo seeds it; there is no upload or update path.
- No pagination. `topK` is capped at 50, and `GET /api/v1/documents/:id` returns the whole article.
- No LLM. Answers are extractive and come with citations.

**Retrieval**

- Dense vectors only. No BM25, hybrid search, RRF, or reranker.
- No evaluation harness, so relevance claims are architectural, not measured with recall@k or MRR.
- Scores are store-native and not comparable across stores. Only `rank` is.
- No query-embedding cache; every search runs the model.
- The cold seed embeds 2,258 chunks in batches of 16. It is CPU-bound, so the first seed takes
  longer than one large batch, but peak memory stays bounded.

**Operations**

- No migration tool. `init()` creates or updates the schema; changing it needs a manual step.
- No metrics, traces, or request IDs. Logging is console output.
- No rate limiting. `POST /api/v1/chunk` and every search embed text on the CPU.
- The showcase is a demo, not monitoring. When an API is down it shows the recorded sample.

**Security**

- CORS is `*` for the local showcase (ADR 0021). There is no auth, no cookies, and no rate limit.
- Do not expose this stack to the public internet unchanged.

## Risks and mitigations

| Risk | Why it matters | Mitigation |
| --- | --- | --- |
| `pnpm test:int` wipes stores | It calls `reset()` before seeding | Run it only against the local compose project; never point it at shared data |
| `docker compose down -v` removes volumes | All three stores lose their seeded data | Expected; re-seed on the next boot. Do not run it on an environment you want to keep |
| MongoDB hostname and volume coupling | The Atlas runner names the replica set after the hostname; an old volume can fail to start | Keep `hostname: mongo` and the `mongoconfig` volume; use `down -v` when switching images (ADR 0025) |
| MongoDB derivative drifts from upstream | The compact image copies paths from `mongodb/mongodb-atlas-local:8.0`; a new upstream tag can break the build or `$vectorSearch` | CI builds and contract-tests the derivative; pin a digest or rebuild deliberately on upgrade |
| ONNX model download | The first local run needs network; the model revision is not pinned | The Docker image bakes the model; keep `.cache/models`; pre-fetch with `pnpm --filter @rag/api fetch-model` |
| Pinned runtimes and images | Node 26, pnpm 12.25.1, and the store tags are exact; older environments fail | `.nvmrc`, `packageManager`, and compose tags are the contract. Upgrade deliberately |
| Port collisions | 3001–3003, 5432, 27017, 6333, 8080, and 5173 are fixed defaults | Change `PORT` and compose mappings; the showcase expects the API ports |
| CI cost and time | The contract job pulls a 669 MB source image and starts three stores; no layer cache | Acceptable for now; add `type=gha` cache if it becomes noisy (ADR 0026) |
| No branch protection | A direct push can put a red commit on `main` | Enable branch protection with the three CI jobs as required checks |
| Public exposure | Wildcard CORS, no auth, CPU-bound embedding | Keep it local; put auth, limits, and an origin allowlist in front before exposing it |
| Corpus licensing | Article text is CC BY-SA 4.0; code is MIT | Keep `corpus/LICENSE` and `SOURCES.md` with any redistribution; share-alike applies to the text |

## Backlog

### P1 — repository hygiene

- Enable branch protection on `main` with the CI jobs as required checks.
- Add the CI badge to the README.
- Add Dependabot or Renovate for npm packages, Docker images, and GitHub Actions.
- Add a reset/reseed command or document the exact store-specific reset procedure.
- Add request logging with request IDs and a `/metrics` endpoint.

### P2 — demo polish

- **Showcase GIFs** after the visual polish: record 2–3 short loops (pipeline, chunking, three
  vaults) with the three APIs live, store them under `docs/assets/showcase/`, and embed them in
  the README. Keep each GIF under ~5 MB and verify the page still respects
  `prefers-reduced-motion`.
- Before recording: 3/3 APIs live, responsive at mobile and desktop widths, no layout shift,
  correct badges, and a visible fallback when an API is down.
- Add healthchecks for the three API services and make the showcase wait for them.
- Benchmark seed time and p50/p95 search latency per store on the same corpus.
- Add a query-embedding cache if repeated queries become common.

### P3 — v1.1 retrieval depth

From ADR 0012:

- Hybrid search (BM25 plus vectors, RRF).
- Evaluation harness with recall@k and MRR.
- Reranker.
- Optional hosted LLM generator.
- 2D projection of the embedding space.
- Exact-versus-ANN comparison toggle.
- Six progressive lessons.

### Explicitly out of scope

Authentication, cloud deployment, npm publishing, and a CLI or project generator (ADR 0012).

## GitHub metadata

These settings live in GitHub, not in this repository.

**About**

```text
One RAG pipeline, three vector stores: PostgreSQL + pgvector, MongoDB Atlas Local, and Qdrant. Same corpus, chunker, embedder, and HTTP contract — only the storage adapter changes. Node 26 + TypeScript, with ADRs, contract tests, an illustrated showcase, and extractive answers (no LLM in v1).
```

**Topics**

```text
rag, retrieval-augmented-generation, vector-database, vector-search, pgvector, postgresql, mongodb, mongodb-atlas, qdrant, embeddings, semantic-search, typescript, nodejs, docker, openapi, onnx, ai-engineering, database-comparison, software-architecture, portfolio-project
```

Optional command if `gh` is authenticated:

```bash
gh repo edit christianjtr/rag-three-ways \
  --description "One RAG pipeline, three vector stores: PostgreSQL + pgvector, MongoDB Atlas Local, and Qdrant. Same corpus, chunker, embedder, and HTTP contract — only the storage adapter changes. Node 26 + TypeScript, with ADRs, contract tests, an illustrated showcase, and extractive answers (no LLM in v1)." \
  --add-topic rag,retrieval-augmented-generation,vector-database,vector-search,pgvector,postgresql,mongodb,mongodb-atlas,qdrant,embeddings,semantic-search,typescript,nodejs,docker,openapi,onnx,ai-engineering,database-comparison,software-architecture,portfolio-project
```

**Website:** leave empty; the API is local.

**Social preview:** use a still from the showcase once the GIFs exist. Until then, the default is
fine.

## First tasks for the next owner

1. Run the verification commands above and confirm the CI baseline.
2. Read the decisions in the reading order above.
3. Pick one P1 item; branch protection and dependency automation give the most value per hour.
4. If you change architecture, stack, dependencies, or approach, add a new ADR in the same pull
   request. Existing ADRs are immutable.
5. If you change the corpus, regenerate `SOURCES.md` and reset the stores before testing.

## Docs map

| Document | What it answers |
| --- | --- |
| [README](../README.md) | How to run it |
| [Architecture](./architecture.md) | How the API, pipeline, and showcase fit together |
| [Glossary](./glossary.md) | What the jargon means |
| [OpenAPI](./openapi.yaml) | The HTTP contract |
| [ADRs](../memory/adrs/README.md) | Why each decision was made |
| [Corpus README](../corpus/README.md) | Source, shape, and license of the corpus |
