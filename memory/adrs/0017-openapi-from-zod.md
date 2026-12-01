# 0017. OpenAPI 3.1 generated from Zod

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The API must be documented and explorable. A hand-written YAML file duplicates the schema already
expressed in Zod and drifts silently after the first change. Swagger UI is the most familiar
interface for reviewers.

## Decision

- Single source of truth: the Zod schemas in `apps/api/src/http/schemas.ts`.
- `zod-openapi` (`createDocument`) builds an OpenAPI **3.1** document from those schemas and the
  route definitions in `apps/api/src/openapi.ts`.
- `swagger-ui-express` serves the spec at `/docs`; the document is also available at
  `/openapi.json` and `/openapi.yaml`.
- `scripts/openapi.ts` writes the YAML to `docs/openapi.yaml`, which is committed.
- CI runs `pnpm openapi` followed by `git diff --exit-code docs/openapi.yaml`. A schema change
  without regenerating the file fails the build.
- The spec declares the three local servers (`3001`, `3002`, `3003`) and states that `STORE`
  changes the backend, not the contract.

## Consequences

- Adding or changing an endpoint means updating Zod, the route metadata, and the generated YAML.
- OpenAPI 3.1 is emitted natively; Swagger UI 5 supports it. For a handful of endpoints, the known
  3.1 rendering cost in Swagger UI is irrelevant.
- If Swagger UI misbehaves under Express 5/ESM, Scalar is the fallback middleware and the spec is
  unaffected.
- `docs/api.md` is not maintained; the generated spec replaces it.
