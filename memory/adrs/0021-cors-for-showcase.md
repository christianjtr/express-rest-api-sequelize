# 0021. Permissive CORS for the local showcase

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The showcase (ADR 0011) is served by its own origin: `localhost:5173` during development and
`localhost:8080` from nginx in compose. It calls the three APIs on `localhost:3001`, `3002`, and
`3003` directly, so every request is cross-origin and the browser blocks the response without a
CORS header. The API has no authentication and runs only on the local machine.

## Decision

- The API sends `Access-Control-Allow-Origin: *`, allows `GET`, `POST`, and `OPTIONS`, and allows
  the `Content-Type` header.
- `OPTIONS` requests return `204` before routing.
- No credentials and no cookies are supported, so the wildcard origin is safe.
- No CORS dependency is added; it is a four-line middleware in `http/app.ts`.

## Consequences

- The showcase can call all three APIs from the browser without a proxy.
- If authentication or cookies are ever added, this must become an explicit origin allowlist and
  the wildcard must be removed. That would be a new ADR.
- The policy is local-demo permissive; it must not be copied to a public deployment unchanged.
