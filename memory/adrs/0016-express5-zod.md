# 0016. Express 5 and Zod for the HTTP layer

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The API needs routing, JSON parsing, error handling, and request validation. Fastify was
considered because its schema-first model is a good fit for a documented API, but it would be a
framework switch with a different ecosystem, and the existing Node skill covers Express patterns.

Express 5 is stable, has native async error propagation, and is the most widely understood option
for a portfolio repository. Zod 4 is already needed to describe requests and responses and can
also feed OpenAPI generation.

## Decision

- **Express 5** for routing and middleware.
- **Zod 4** for request validation and shared schema definitions. A small middleware parses
  `body`, `query`, and `params` and returns the uniform error envelope on failure.
- Validation errors return `400` with `details` listing the failing paths.
- Unknown routes return `404`; unexpected errors return `500` with a generic message and are
  logged server-side.

Fastify is rejected for v1. Reconsidering it would require a new ADR.

## Consequences

- One less framework to learn, and Zod schemas can be reused by OpenAPI (ADR 0017) and by tests.
- Express 5 async errors are handled without `try/catch` in every route; handlers must still throw
  typed errors for expected failures.
- No built-in response serialization schema; response shape is enforced by types and tests.
