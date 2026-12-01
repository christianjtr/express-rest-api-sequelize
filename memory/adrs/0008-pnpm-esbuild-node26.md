# 0008. pnpm workspace, esbuild, Node 26

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The repository has two apps (API and showcase) that share a toolchain. Node 26 can execute
TypeScript directly by stripping types, which removes the build step from the development loop.
Production still needs a small, predictable artifact. pnpm is already the local package manager.

## Decision

- **Workspace**: `pnpm` with `pnpm-workspace.yaml`, packages `apps/*`, and `packageManager` pinned
  in the root `package.json`. No `packages/` directory: there is nothing to share as a library yet.
- **Node 26** (`.nvmrc` = `26`). Development runs `node --watch src/index.ts`.
- **TypeScript 6** in `erasableSyntaxOnly` mode. No enums, namespaces, or parameter properties,
  because type stripping cannot erase them.
- **Build**: `esbuild --bundle --packages=external` for the API and for the showcase. `tsc --noEmit`
  runs separately because esbuild does not typecheck.
- **Dependencies at runtime** come from `pnpm deploy --prod`, not from the bundle. Native modules
  (`onnxruntime-node`, MongoDB optional drivers such as `kerberos`, `snappy`, `@mongodb-js/zstd`,
  `aws4`, `socks`) must never be bundled.
- **Corepack is absent in Node 26**, so the Docker image installs pnpm with `npm install -g`.

## Consequences

- Fast dev loop and a small bundle, with types verified in a second step. Both are required by CI.
- `erasableSyntaxOnly` constrains how we write TypeScript; this is intentional and enforced by the
  compiler.
- A dependency that only works when bundled will fail at runtime; keep the external list honest.
