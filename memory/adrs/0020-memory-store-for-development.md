# 0020. In-memory store for tests and Docker-free development

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The HTTP layer (ADR 0016) depends only on the `Store` port, so it can be tested against a fake.
But the API also has to boot before the three real adapters exist, and the showcase (ADR 0011)
needs an API to talk to while Docker is not part of the workflow. Starting every review with
"bring up Postgres first" slows the loop and makes the generated docs and routes unreviewable on
their own.

## Decision

- `MemoryStore` implements the same `Store` port with a `Map` and brute-force cosine similarity.
- It is selected with `STORE=memory`. It is a **development and test fixture**, not a fourth
  flavor of the comparison, and it is never used in the Docker services. Until the Postgres
  adapter lands, it is also the fallback when `STORE` is unset.
- On boot with `STORE=memory`, the API reads `corpus/games.jsonl`, chunks it, embeds it with the
  configured embedder, and keeps the result in process memory. Nothing is persisted.
- The three real stores stay the subject of the contract suite; the memory store is not part of
  that matrix.

## Consequences

- `pnpm dev` works with no containers, which keeps the HTTP contract, OpenAPI, and showcase
  reviewable while the adapters land.
- `STORE=memory EMBEDDER=fixture` is the fast, fully offline path for tests and UI work. With
  `EMBEDDER=onnx` it still needs the model cache but no database.
- Scores are in-process cosine values and exist only for that run, so they must never be compared
  with the three stores.
- The memory store is a second implementation of the port. It is small and must follow the port
  when the interface changes.
