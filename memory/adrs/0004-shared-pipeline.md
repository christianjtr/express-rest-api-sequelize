# 0004. One chunker and one embedder for all stores

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

Comparing stores is only meaningful if the vectors are identical. A different chunk boundary or a
different embedding model would dominate the comparison. At the same time, tests and CI must run
offline, without downloading a model or reaching the network.

## Decision

- **Chunker**: split each article by section heading, then by paragraph up to a token budget, with
  a small overlap between adjacent chunks. Deterministic, no model involved.
- **Embedder**: `Xenova/all-MiniLM-L6-v2`, 384 dimensions, executed locally through
  `@huggingface/transformers` on ONNX Runtime. No hosted API.
- **Embedder interface**: a small `Embedder` port with `embed(text)` and `embedBatch(texts)`.
- **Selection**: `EMBEDDER=onnx|fixture`. `fixture` is a deterministic hash-based embedder used by
  unit tests and CI; `onnx` is the real model used for the demo seed and the Docker image.
- The model is downloaded once at image build time into `.cache/models` and reused at runtime.

## Consequences

- Every store sees the same input vectors, so retrieval differences come from the store.
- CI stays offline and fast; it does not prove embedding quality, only pipeline correctness.
- The fixture embedder is not semantically meaningful. Tests that assert relevance use fixture
  vectors written on purpose, not natural-language expectations.
- Changing model or dimensions requires re-seeding all three stores and a new ADR.
