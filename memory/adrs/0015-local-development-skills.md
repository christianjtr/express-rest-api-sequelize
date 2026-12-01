# 0015. Local development skills

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The project benefits from opinionated, up-to-date guidance for its stack (Node, Vitest, Docker
Compose, Postgres, MongoDB, Qdrant, ADRs). Installing third-party skills globally would pollute
unrelated projects and hide a dependency that belongs to this repository.

## Decision

Install skills **at project scope**, not globally, with `skills.sh` targeting OpenCode. No `-g`.
They are development tools, not part of the product:

- `.agents/skills/` and `skills-lock.json` are gitignored.
- `.agents` is excluded from the Docker build context.

Selected skills:

| Skill | Reason |
| --- | --- |
| `mcollina/skills@node` | Type stripping and graceful shutdown |
| `antfu/skills@vitest` | Vitest 5 practices |
| `docker/skills@docker-compose-patterns` | Official compose patterns |
| `supabase/agent-skills@supabase-postgres-best-practices` | Postgres and pgvector |
| `mongodb/agent-skills@mongodb-search-and-ai` | Atlas Search and Vector Search |
| `qdrant/skills@qdrant-search-quality` | Chunking, models, hybrid, evaluation |
| `affaan-m/ecc@architecture-decision-records` | Nygard ADR workflow |

The ADR workflow skill defaults to `docs/adr`; the project overrides that to `memory/adrs`.

Install (project scope, `skills.sh` 1.9.1). Run from the repository root, review each skill before
first use, and never add `-g`:

```bash
npx -y skills@latest add mcollina/skills       -s node                             -a opencode -y
npx -y skills@latest add antfu/skills          -s vitest                           -a opencode -y
npx -y skills@latest add docker/skills         -s docker-compose-patterns          -a opencode -y
npx -y skills@latest add supabase/agent-skills -s supabase-postgres-best-practices -a opencode -y
npx -y skills@latest add mongodb/agent-skills  -s mongodb-search-and-ai             -a opencode -y
npx -y skills@latest add qdrant/skills         -s qdrant-search-quality            -a opencode -y
npx -y skills@latest add affaan-m/ecc          -s architecture-decision-records    -a opencode -y
```

Installed at: `.agents/skills/<name>/`, with `skills-lock.json` at the repository root. Neither is
committed.

## Consequences

- The install is reproducible from this ADR, because the lockfile is deliberately not committed.
- A fresh clone does not get the skills; run the install command when needed.
- Third-party skill scripts are reviewed before execution. Some audit with a scanner warn; that is
  not a reason to run them blindly.
- Skills can go stale; the ADR records what was chosen, not a guarantee it still applies.
