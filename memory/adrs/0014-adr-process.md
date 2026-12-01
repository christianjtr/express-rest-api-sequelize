# 0014. ADR process and location

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

Conversations and session memory explain why a decision was made, but they are not part of the
repository and they disappear from the reviewer's view. Decisions that live only in chat get
relitigated, and the code loses the reasoning behind it.

## Decision

- ADRs live in `memory/adrs/`.
- Format: Nygard (Context, Decision, Consequences) with a status header.
- Files are numbered and immutable. Correcting an accepted ADR means writing a new one that
  supersedes it, with both indexes updated.
- `memory/adrs/README.md` is the index and the source of truth for decision status.
- One decision per ADR, written before the code that depends on it.
- Any change to architecture, stack, or approach requires an accepted ADR in the same pull
  request. `AGENTS.md` encodes this rule for automated contributors.

Engram remains the place for working memory and recall across sessions; it does not replace ADRs,
and ADRs are not a transcript of the chat.

## Consequences

- Every non-trivial decision costs a short document. That friction is intentional.
- Reviewers can challenge a decision in the ADR instead of reverse-engineering it from the diff.
- The index must be kept current; a missing row is a process bug.
