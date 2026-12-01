# 0009. One image, three API services

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The thesis is that only the adapter changes. Building a separate image per store would contradict
that, add build time, and let the images drift apart. Compose must still give each store its own
API because the three must run side by side for a live comparison.

## Decision

- One flavor-blind multi-stage `Dockerfile` with two targets: `api` and `showcase`. No
  `ARG STORE`; the flavor is runtime configuration only.
- `compose.yaml` defines one store container per flavor and three API services built from the same
  `api` target: `api-postgres:3001`, `api-mongo:3002`, `api-qdrant:3003`. Each sets `STORE`, its
  port, and its store URL.
- A YAML anchor (`x-api`) holds the shared image, build target, and environment.
- Every store service has a healthcheck; APIs use `depends_on: condition: service_healthy`.
- The showcase is served by nginx from the `showcase` target on port 8080.
- The ONNX model is baked into the image so runtime needs no network.

## Consequences

- The image is larger because it carries the model, and it must be rebuilt when the model changes.
- Startup order is explicit but slow: Atlas Local can take over a minute, so a cold `up` is not
  instant.
- Store credentials are demo values committed on purpose. They are not reusable outside localhost.
- Scaling the API is per-flavor; there is no shared gateway.
