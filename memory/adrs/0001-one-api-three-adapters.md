# 0001. One API, three storage adapters

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The point of this repository is to compare how three vector stores behave on the same corpus and
the same retrieval pipeline. Building three applications would make every comparison ambiguous:
a different chunker, a different prompt, or a different endpoint would explain the difference
better than the store.

## Decision

One codebase exposes one HTTP API. The `STORE` environment variable (`postgres`, `mongo`,
`qdrant`) selects an adapter at startup. Every adapter implements the same `Store` port:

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

`core/` never imports a concrete store. `stores/index.ts` is the only factory and the only place
that knows all three exist. The HTTP layer depends on `Store`, never on an implementation.

## Consequences

- The retrieval contract is testable once and run three times (see ADR 0010).
- Store-exclusive capabilities cannot leak into the shared endpoint. Hybrid search, if added,
  must be expressible for all three or exposed as an optional, documented extension.
- A bug in the pipeline affects all three flavors by design; that is the point.
- The three API processes are the same build artifact (ADR 0009).
