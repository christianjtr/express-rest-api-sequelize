# AGENTS.md

Rules for anyone — human or automated — changing this repository.

## Decisions

- Any change to architecture, stack, dependencies, or approach requires an **accepted ADR** in
  `memory/adrs/`, added in the same pull request.
- ADRs are immutable. To reverse a decision, write a new ADR that supersedes the old one and
  update `memory/adrs/README.md`.
- Read the existing ADRs before proposing a change. Most obvious questions are already answered
  there.

## Commands

```bash
pnpm install          # install the workspace
pnpm dev              # API with node --watch (no build step)
pnpm dev:showcase     # showcase on http://localhost:5173
pnpm lint             # eslint
pnpm typecheck        # tsc --noEmit, all packages
pnpm test             # unit + http tests
pnpm test:int         # contract tests against real stores (needs Docker)
pnpm corpus           # regenerate corpus/games.jsonl and SOURCES.md from Wikipedia
pnpm openapi          # regenerate docs/openapi.yaml from the Zod schemas
pnpm build            # esbuild bundles
```

## Conventions

- Node 26 executes TypeScript directly. It strips types, so **no enums, namespaces, or parameter
  properties**; `erasableSyntaxOnly` enforces this.
- ESM only. Relative imports include the `.ts` / `.js` extension as required by the package.
- `core/` must not import a concrete store. Stores implement the `Store` port.
- No new dependency without a reason another developer can read. Prefer the standard library and
  what is already installed.
- Every new behavior that branches or loops gets a small test. Trivial changes do not.
- Conventional commits. Branches are verbose and prefixed by type, for example
  `feat/postgres-store-adapter`.

## Local tools

- `.agents/skills/` and `skills-lock.json` are local development tools. Do not commit them.
- `.agents` is excluded from the Docker build context.
