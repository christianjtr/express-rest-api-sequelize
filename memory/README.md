# Memory

Two kinds of memory, two jobs:

| Where | What it holds | Lifetime |
| --- | --- | --- |
| `memory/adrs/` | Decisions, with context and consequences | Durable, versioned with the code |
| Engram | Working notes, recall across sessions | Session-level, not committed |

ADRs are the source of truth for *why* the repository looks the way it does. They are immutable:
to change a decision, add a new ADR that supersedes the old one.

- Index: [adrs/README.md](./adrs/README.md)
- Template: [adrs/template.md](./adrs/template.md)

Engram is not a substitute for an ADR, and an ADR is not a transcript of the chat.
