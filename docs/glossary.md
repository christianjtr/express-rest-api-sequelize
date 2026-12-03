# Glossary

The vocabulary this repository uses, in plain English. If a definition and an ADR disagree, the
ADR wins.

## The pipeline

| Term | Meaning | Where it appears |
| --- | --- | --- |
| RAG | Retrieval-Augmented Generation: retrieve relevant text, then ground an answer in it instead of relying only on model parameters. | [README](../README.md), ADR 0007 |
| Corpus | The fixed set of source documents a demo runs on. Here: 48 Wikipedia video-game articles. | [`corpus/games.jsonl`](../corpus/games.jsonl), ADR 0019 |
| Document | One source article, identified by a slug. It becomes many chunks but remains one document. | [`core/types.ts`](../apps/api/src/core/types.ts), ADR 0022 |
| Chunk | A slice of a document small enough to embed and retrieve. | [`core/chunker.ts`](../apps/api/src/core/chunker.ts), ADR 0004 |
| Chunk overlap | Characters repeated at the end of one chunk and the start of the next, so a sentence cut at a boundary still appears intact. | [`core/chunker.ts`](../apps/api/src/core/chunker.ts) |
| Embedding | A fixed-length numeric vector that represents text meaning; similar texts get nearby vectors. | [`core/embedder.ts`](../apps/api/src/core/embedder.ts), ADR 0004 |
| Dimensions | How many numbers an embedding contains. All three stores use 384 here. | [`core/embedder.ts`](../apps/api/src/core/embedder.ts) |
| Embedder | The component that turns text into embeddings. ONNX MiniLM locally; a deterministic fixture in tests. | ADR 0004 |
| Seed | Chunk, embed, reset, and load the corpus into an empty store. | [`seed.ts`](../apps/api/src/seed.ts) |
| Extractive answer | An answer assembled from sentences already present in the retrieved chunks, with citations. No generation. | [`core/answer.ts`](../apps/api/src/core/answer.ts), ADR 0018 |
| Citation | The document, section, URL, and rank that support an answer. | ADR 0007 |

## Retrieval and storage

| Term | Meaning | Where it appears |
| --- | --- | --- |
| Vector store | A database or extension optimized for storing embeddings and finding nearest neighbors. | ADR 0002 |
| Store port | The small interface every adapter implements: `init`, `reset`, `upsert`, `search`, `getDocument`, `stats`. | [`core/types.ts`](../apps/api/src/core/types.ts), ADR 0001 |
| Adapter | The concrete implementation for one engine. Same port, different query language. | [`stores/`](../apps/api/src/stores/) |
| Top-K | How many nearest chunks to return. Capped at 50; default 5. | [`http/schemas.ts`](../apps/api/src/http/schemas.ts) |
| Cosine similarity | Measures the angle between two vectors; higher is more similar. PostgreSQL stores cosine distance, so lower is better there. | ADR 0006 |
| Score | The store-native similarity number. It is not comparable across stores; only `rank` is. | ADR 0006 |
| Rank | The 1-based position in the result list; the only cross-store ordering signal. | ADR 0006 |
| Metadata | Structured fields attached to a chunk (genre, platform, year, developer) used for filtering. | ADR 0004 |
| Filter | A constraint on metadata applied together with the vector search. | ADR 0006 |
| Payload | Qdrant's name for the metadata stored next to a vector. | ADR 0023 |
| ANN | Approximate nearest neighbor search: faster than checking every vector, at the cost of possibly missing a true neighbor. | ADR 0002 |
| Exact search | Comparing the query against every vector. Slower, but guaranteed to find the true nearest neighbors. | ADR 0012 |
| HNSW | Hierarchical Navigable Small World, a graph index for ANN. PostgreSQL and Qdrant use it here. | ADRs 0022 and 0023 |
| `$vectorSearch` | MongoDB Atlas aggregation stage that runs ANN over a vector index and can filter on indexed fields. | ADR 0024 |
| pgvector | PostgreSQL extension adding vector types, distance operators, and indexes. | ADR 0022 |
| Collection | Qdrant's container for points; analogous to a table. | ADR 0023 |
| Payload index | Qdrant's index on payload fields used by filters. | ADR 0023 |

## Testing, docs, and operations

| Term | Meaning | Where it appears |
| --- | --- | --- |
| Contract test | One shared suite every adapter must pass against the real engine; 13 tests per store. | [`store-contract.ts`](../apps/api/test/contract/store-contract.ts), ADR 0010 |
| Fixture embedder | A deterministic embedder for tests and CI; same interface, no model download. | [`fixture-embedder.ts`](../apps/api/src/core/fixture-embedder.ts) |
| ONNX | Open Neural Network Exchange; the runtime used to run the MiniLM model locally. | [`onnx-embedder.ts`](../apps/api/src/core/onnx-embedder.ts) |
| Memory store | An in-process `Map` plus brute-force cosine store for development and route tests. Not a fourth flavor. | ADR 0020 |
| OpenAPI | A machine-readable description of the HTTP API, generated from the Zod schemas. | ADR 0017 |
| Swagger UI | The interactive page at `/docs` that renders the OpenAPI spec. | ADR 0017 |
| ADR | Architecture Decision Record: a short, immutable note explaining one decision and its consequences. | [`memory/adrs/README.md`](../memory/adrs/README.md) |

## Deferred to v1.1

| Term | Meaning | Where it appears |
| --- | --- | --- |
| Hybrid search | Combining lexical (keyword) and vector retrieval, then merging the results. | ADR 0012 |
| BM25 | A classic keyword-ranking function based on term frequency and document frequency. | ADR 0012 |
| RRF | Reciprocal Rank Fusion: merges ranked lists by summing `1/(k + rank)`; a common hybrid-search combiner. | ADR 0012 |
| Reranker | A slower second-stage model that reorders an initial candidate list for relevance. | ADR 0012 |
| Recall@k | Of the known relevant items, how many appear in the top k results. | ADR 0012 |
| MRR | Mean Reciprocal Rank: averages `1/rank` of the first relevant result across queries. | ADR 0012 |
| Hosted generator | An optional LLM API that writes the final answer from retrieved context; not in v1. | ADR 0012 |
| 2D projection | Flattening embeddings to two dimensions for a visual map; deferred. | ADR 0012 |
