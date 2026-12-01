# 0006. HTTP contract and score semantics

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

Three stores return different similarity measures: pgvector exposes a distance, Qdrant a score,
and Atlas a vector search score. Presenting them as the same number invites false comparisons.
Error shapes also drift quickly when each route invents its own.

## Decision

Endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Liveness plus store and embedder name |
| `GET` | `/api/v1/meta` | Corpus and store statistics |
| `POST` | `/api/v1/search` | Retrieve ranked chunks |
| `POST` | `/api/v1/answer` | Extractive answer with citations |
| `GET` | `/api/v1/documents/{id}` | One article with its chunks |
| `POST` | `/api/v1/chunk` | Show how a text is chunked |

Rules:

- `rank` is the store-independent position, starting at 1. It is the only cross-store ordering
  signal.
- `score` is the raw, store-native similarity, documented as **not comparable across stores**.
  Postgres normalizes cosine distance to `1 - distance` only to keep the direction consistent.
- Filters use one shape: `{ genre?, platform?, year?, developer? }`, combined with AND.
- `topK` defaults to 5 and is capped at 50.
- Errors always return `{ "error": { "code", "message", "details"? } }` with an appropriate status.
- Request and response bodies are validated by Zod (ADR 0016) and documented by the generated
  OpenAPI spec (ADR 0017).

## Consequences

- The showcase can sort by `rank` and must not imply that `score` is comparable.
- Store-specific extras, when needed, go under a namespaced field rather than polluting the
  shared shape.
- No authentication: the API is a local demo.
