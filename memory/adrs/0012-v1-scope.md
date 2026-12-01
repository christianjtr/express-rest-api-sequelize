# 0012. v1 scope, language, and deferred work

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

An unbounded RAG project can absorb months: hybrid search, rerankers, evaluation, multiple models,
a UI framework, and a cloud deployment. The comparison of three stores is already a complete
story. The scope must be small enough to finish and honest about what is missing.

## Decision

**In v1:**

- Three stores behind one contract, dense retrieval, metadata filters.
- Extractive answer with citations.
- Snapshotted video game corpus and an offline seed.
- Animated one-page showcase.
- Documentation, ADRs, tests, CI, and Docker.

**Deferred to v1.1:**

- Hybrid search (BM25 plus vectors, RRF).
- Evaluation harness with recall@k and MRR.
- Optional OpenAI or other hosted generator.
- Six progressive lessons.
- 2D projection of the embedding space.
- Exact-versus-ANN comparison toggle.

**Language:** documentation, code, corpus, and showcase copy in English. A short Spanish section
in the README for the author's context.

**Never in scope:** authentication, a CLI or project generator, npm publishing, cloud services.
The project is local and runs on Docker.

## Consequences

- The v1 story is coherent and finishable; deferred items are recorded rather than forgotten.
- Saying "not in v1" is part of the answer when the demo is reviewed.
- Each deferred item that gets built needs its own ADR and must not silently change the contract.
