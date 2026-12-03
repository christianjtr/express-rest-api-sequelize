# 0026. CI validates the contract against the three stores

- Status: Accepted
- Date: 2026-12-03
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The repository had no CI. The unit and HTTP tests are fast and need no Docker, but the suite that
actually proves the three flavors agree is `pnpm test:int`: 13 contract tests per store, run
against real Postgres, MongoDB and Qdrant. Two things can drift silently without CI:

- The three adapters can diverge from the shared contract while every unit test still passes.
- `docs/openapi.yaml` is generated from the Zod schemas. A schema edit that is not regenerated
  leaves the committed spec behind.

The MongoDB flavor also depends on `docker/mongo/Dockerfile` (ADR 0025), so CI is the place that
proves the derivative image still builds and still serves `$vectorSearch`.

## Decision

One workflow, `.github/workflows/ci.yml`, triggered on pull requests and on pushes to `main`,
with three parallel jobs.

**`checks`** runs `lint`, `typecheck`, `test`, `build`, then regenerates the OpenAPI spec and fails
on `git diff --exit-code -- docs/openapi.yaml`. That turns spec drift into a red build instead of
a stale file.

**`contract`** starts the stores with the same compose file used in development:

```bash
docker compose up -d --build --wait --wait-timeout 300 postgres mongo qdrant
pnpm test:int
```

`--wait` does not return until the three healthchecks pass, and the job prints the store logs when
it fails. The healthchecks are the readiness contract: `pg_isready` proves the server accepts
connections to the `rag` database, Qdrant's `/readyz` proves the shards are ready, and the Atlas
runner healthcheck proves mongod has a primary. Readiness is not reimplemented in shell loops.

The suite runs with `EMBEDDER=fixture`, so CI does not download the ONNX model.

**`image`** builds the two runtime targets, `api` and `showcase`, so a broken Dockerfile fails
before merge.

The workflow assumes the default branch is `main`, which the repository rename (stage 9) makes
true.

## Consequences

- Pull requests validate the real contract, not a mock. A divergence between stores fails CI.
- The `contract` job starts cold: about 3–5 minutes plus a 669 MB pull for the Atlas Local source
  image that builds the MongoDB derivative. No layer cache is configured yet; if it becomes
  annoying, `docker/build-push-action` with `type=gha` is the next step.
- `image` downloads the ONNX model during the Docker build, which is the slowest single step of
  that job. It validates the same artifact that would be published.
- The jobs are independent, so lint feedback arrives before the slow contract job finishes.
- CI needs Node 26 from `.nvmrc` and pnpm from `packageManager`. If a runner image drops either,
  the workflow pins an explicit version.
- The contract suite empties and re-seeds its stores. That is safe on ephemeral CI containers and
  is why the README warns against pointing `test:int` at data worth keeping.
- Removing a compose healthcheck would remove the gate, not just the status display. The
  healthchecks are part of the CI contract, not cosmetics.
