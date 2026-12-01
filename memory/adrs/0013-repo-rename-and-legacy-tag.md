# 0013. Rename the repo and tag the legacy code

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The repository previously held a small Express/Sequelize assignment. It has unrelated history,
a different purpose, and a name that no longer describes the work. Deleting the old code outright
would erase a reference the author may still want.

## Decision

- Before rewriting, tag the old state as `legacy/express-sequelize`.
- Rename the repository to `rag-three-ways`.
- Replace the contents on a dedicated branch rather than forcing history or rewriting commits.
- The legacy code stays reachable through the tag; it is not maintained.

## Consequences

- The old assignment remains available without cluttering the working tree.
- Git history is preserved and the new project starts from a clean baseline.
- Anyone looking for the assignment must check out the tag, not `main`.
