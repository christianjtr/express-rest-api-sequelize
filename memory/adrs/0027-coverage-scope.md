# 0027. Coverage measures the unit-testable surface

- Status: Accepted
- Date: 2026-12-03
- Deciders: Christian Torrealba
- Supersedes: 0010 (coverage clause only)

## Context

ADR 0010 set a coverage target of 80% lines on `src/`. The number is not meaningful for the
store adapters: the default suite never talks to Postgres, MongoDB, or Qdrant, so every adapter
counts as 0% there. Reporting the whole of `src/` therefore shows 52% lines even though the code
the unit and HTTP tests own is at 89%. The adapters are not untested; they are tested by the
contract suite against the real engines.

A number that mixes those two facts is misleading, and a target nobody can reproduce from the
documented commands is not a target.

## Decision

- Line coverage is measured on the code the unit and HTTP suites own: `src/core/`, `src/http/`,
  `src/config.ts`, and `src/corpus.ts`.
- The floor is 80% lines, enforced by `pnpm test:coverage` and by the `checks` job in CI.
- Store adapters are excluded from line coverage. The contract suite is their proof, and a store
  adapter is done when that suite passes.
- If a file moves into or out of the measured surface, update the `coverage.include` list in
  `apps/api/vitest.config.ts` in the same change.

## Consequences

- The coverage number now answers one question: does the code that unit tests can reach stay
  covered? It is 89% lines at the time of this decision.
- Adding a fourth store does not lower the number and does not create pressure to mock a real
  engine just to raise it.
- Coverage is still a floor, not a goal. A passing contract suite remains the stronger signal
  for adapter correctness.
- The contract suite is not instrumented, so adapter branch coverage is unknown by design. If
  that becomes important, it needs a separate decision and a way to run coverage against real
  stores.

## Alternatives considered

- **Instrument the contract suite.** Rejected for now: it needs coverage collection across three
  external engines and would make the slowest job slower.
- **Lower the threshold to 50%.** Rejected: it would hide regressions in `core/` and `http/`.
- **Drop the coverage claim.** Rejected: the target is useful for the code unit tests own; it
  only needed an honest scope.
