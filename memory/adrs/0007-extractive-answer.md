# 0007. Extractive answer with citations, no LLM in v1

- Status: Superseded by ADR-0018 (selection rule only)
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

A RAG demo is expected to answer a question, not only return chunks. Calling a hosted LLM would
require an API key, network access, and money, and would turn a deterministic system into a
non-reproducible one. The repository compares storage, not models.

## Decision

`POST /api/v1/answer` is **extractive** by default:

1. Run the same retrieval as `/search`.
2. Take the top chunks above a similarity threshold.
3. Select the most relevant sentences, preserving their order.
4. Return the answer as text plus a `citations` array with `documentId`, `title`, `url`,
   `section`, and `rank`.

An optional generator can be added later behind a flag, but v1 ships with no LLM dependency.

## Consequences

- Answers are reproducible, verifiable, and cannot hallucinate. The trade-off is that they read
  like assembled quotes rather than prose.
- The answer quality is bounded by the chunker and the embedder, which is honest for a retrieval
  demo.
- Adding a generator means a new ADR, a new dependency, and a way to test it offline.
