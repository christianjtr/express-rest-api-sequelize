# Architecture Decision Records

Durable decisions for `rag-three-ways`. Each ADR follows the Nygard format and is immutable:
to change a decision, add a new ADR that supersedes the old one.

- Format: `NNNN-short-title.md`
- Template: [template.md](./template.md)
- One decision per ADR, written before the code that depends on it lands
- Any change to architecture, stack, or approach requires an accepted ADR in the same pull request

Engram holds session memory (what we discussed and why, working notes). This folder holds the
durable decisions that outlive the chat.

## Index

| ADR | Title | Status |
| --- | --- | --- |
| [0001](./0001-one-api-three-adapters.md) | One API, three storage adapters | Accepted |
| [0002](./0002-storage-matrix.md) | Storage matrix: pgvector, Atlas Local, Qdrant | Accepted |
| [0003](./0003-games-corpus-and-licensing.md) | Video game corpus and licensing | Superseded by 0019 (metadata source, size) |
| [0004](./0004-shared-pipeline.md) | One chunker and one embedder for all stores | Accepted |
| [0005](./0005-mongo-one-document-per-chunk.md) | MongoDB: one document per chunk | Accepted |
| [0006](./0006-http-contract.md) | HTTP contract and score semantics | Accepted |
| [0007](./0007-extractive-answer.md) | Extractive answer with citations, no LLM in v1 | Superseded by 0018 (selection rule) |
| [0008](./0008-pnpm-esbuild-node26.md) | pnpm workspace, esbuild, Node 26 | Accepted |
| [0009](./0009-one-image-three-services.md) | One image, three API services | Accepted |
| [0010](./0010-testing-and-ci.md) | Testing strategy and CI | Accepted (coverage clause superseded by 0027) |
| [0011](./0011-animated-showcase.md) | Animated arcade showcase | Accepted (visual language superseded by 0028) |
| [0012](./0012-v1-scope.md) | v1 scope, language, and deferred work | Accepted |
| [0013](./0013-repo-rename-and-legacy-tag.md) | Rename the repo and tag the legacy code | Accepted |
| [0014](./0014-adr-process.md) | ADR process and location | Accepted |
| [0015](./0015-local-development-skills.md) | Local development skills | Accepted |
| [0016](./0016-express5-zod.md) | Express 5 and Zod for the HTTP layer | Accepted |
| [0017](./0017-openapi-from-zod.md) | OpenAPI 3.1 generated from Zod | Accepted |
| [0018](./0018-answer-selection-rule.md) | Extractive answer selects top chunks and matching sentences | Accepted |
| [0019](./0019-corpus-snapshot-metadata.md) | Corpus snapshot: curated metadata and full sections | Accepted |
| [0020](./0020-memory-store-for-development.md) | In-memory store for tests and Docker-free development | Accepted |
| [0021](./0021-cors-for-showcase.md) | Permissive CORS for the local showcase | Accepted |
| [0022](./0022-postgres-schema-and-hnsw.md) | PostgreSQL: one table, denormalized metadata, HNSW | Accepted |
| [0023](./0023-qdrant-point-model.md) | Qdrant: one point per chunk, UUID v5 ids, payload indexes | Accepted |
| [0024](./0024-mongodb-atlas-vector-search.md) | MongoDB: Atlas Vector Search over one document per chunk | Accepted |
| [0025](./0025-mongodb-image-weight.md) | MongoDB image: a compact derivative of Atlas Local | Accepted |
| [0026](./0026-ci-three-store-contract.md) | CI validates the contract against the three stores | Accepted |
| [0027](./0027-coverage-scope.md) | Coverage measures the unit-testable surface | Accepted |
| [0028](./0028-showcase-illustrated-tour.md) | Illustrated showcase with arcade accents | Accepted |
