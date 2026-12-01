# 0010. Testing strategy and CI

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The pipeline must be trustworthy without Docker, while the adapters can only be trusted against
the real engines. Running everything against Docker on every save is slow; running only unit tests
would never catch a wrong query filter or a broken index definition.

## Decision

Three layers:

1. **Unit** (`test/unit`): chunker, extractive answer, config parsing, fixture embedder. No
   network, no Docker.
2. **HTTP** (`test/http`): routes against a fake in-memory `Store`, using `supertest`. Proves the
   contract and the error envelope, not the stores.
3. **Contract integration** (`test/contract`): one shared suite executed against each real store.
   Runs with `pnpm test:int`, requires compose services, and uses the fixture embedder to stay
   offline and deterministic.

Coverage target: 80% lines on `src/`, measured with `@vitest/coverage-v8`.

CI runs, in order: `pnpm install --frozen-lockfile`, `lint`, `typecheck`, `test`, `build`,
OpenAPI generation plus `git diff --exit-code docs/openapi.yaml`, and the integration suite with
Docker services.

## Consequences

- A store adapter is only considered done when the same contract suite passes for it.
- Integration tests are slower and need port and readiness handling; they are excluded from the
  default `pnpm test`.
- Coverage is a floor, not a goal. The contract suite is the real safety net.
