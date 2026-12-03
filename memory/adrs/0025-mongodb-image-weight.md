# 0025. MongoDB image: a compact derivative of Atlas Local

- Status: Accepted
- Date: 2026-12-03
- Deciders: Christian Torrealba
- Supersedes: —

## Context

`mongodb/mongodb-atlas-local:8.0` was the heaviest image in the matrix:

| Image | Compressed | On disk |
| --- | --- | --- |
| `mongodb/mongodb-atlas-local:8.0` | 669 MB | 2.09 GB |
| `pgvector/pgvector:pg18` | — | 680 MB |
| `qdrant/qdrant:v1.20.3` | — | 295 MB |

The image carries more than the server:

- `mongod` (203 MB) and `mongot`, the Lucene-based search process (a 182 MB JAR and a 348 MB
  JDK).
- `mongosh` (190 MB) and the database tooling bundle (`mongodump`, `mongorestore`,
  `mongoexport`, `mongoimport`, `mongofiles`, `mongostat`, `mongotop`, about 140 MB).
- A full JDK: `jmods` (82 MB), `src.zip` (52 MB), `ct.sym` (11 MB), `man`, `include` and `legal`.

This API never uses the shell or the tooling: it talks to `mongod` through the Node driver, and
the bundled Atlas runner starts and healthchecks both processes.

Lighter MongoDB images exist, but none keeps native vector search in one container:

- `mongo:8.0-noble` (323 MB compressed) ships `mongod` without `mongot`, so `$vectorSearch`
  does not exist. It would force the API to compute cosine similarity over every document,
  which turns the MongoDB flavor into a document store instead of a vector store.
- `mongodb-community-server:8.3-ubi9-slim` (161 MB) + `mongodb-community-search:1.79.1`
  (352 MB) keep vector search, but need two containers, a manual single-node replica set, a
  `searchCoordinator` user, a `mongot` configuration and volume, and two healthchecks. That is
  the duplication ADR 0002 rejected, for roughly 0.5 GB less disk.

## Decision

Build `rag-three-ways-mongo` from the official image in a two-stage build
(`docker/mongo/Dockerfile`):

1. **Trim.** Delete `mongosh`, the database tooling bundle, and the JDK build files that the
   runtime never loads (`jmods`, `src.zip`, `ct.sym`, `man`, `include`, `legal`). Keep `mongod`,
   `mongot` with its JRE, and `/usr/local/bin/runner`.
2. **Repack.** Copy the resulting tree into `scratch` as a single layer. The copied tree already
   contains glibc, the JVM and the binaries, so a distro base would only add a second copy of
   the same libraries.

The result is 1.26 GB on disk and about 390 MB compressed: 40–42% smaller than the official
image, with the same `$vectorSearch`, the same index definition, and the same runner.

Two compose details keep the data reliable across container recreation:

- `hostname: mongo` is fixed. The Atlas runner names the replica set after the hostname, so
  without it any recreated container opens an existing `/data/db` under a different set name
  and never elects a primary.
- `/data/configdb` is a named volume (`mongoconfig`). It holds the keyfile the runner generates
  on first boot, so recreating the container does not lose it.

## Consequences

- `docker compose up --build` pulls the official image once to build, then runs the compact one.
  A registry would distribute about 390 MB instead of 669 MB.
- There is no `mongosh` or `mongodump` inside the container. The healthcheck uses
  `/usr/local/bin/runner healthcheck`, the same probe as the official image. For an ad-hoc
  shell, run a throwaway container from the official image on the compose network, or use the
  Node driver.
- The build depends on the official image tag; bumping `8.0` rebuilds the derivative.
- The JDK is trimmed, not `jlink`-ed. A smaller runtime would require knowing exactly which
  modules `mongot` loads; the current trim only removes files the JVM never opens.
- Existing volumes from before this change keep the old replica set name. The first boot after
  switching needs `docker compose down -v` (or deleting `mongodata` and `mongoconfig`), which
  costs nothing here because the corpus is re-seeded on the next boot.
- The contract suite still passes 13/13 against the compact image, and the API returns the same
  ids and ranks as pgvector and Qdrant.
