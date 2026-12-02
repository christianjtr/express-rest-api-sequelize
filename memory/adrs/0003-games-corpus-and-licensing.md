# 0003. Video game corpus and licensing

- Status: Superseded by ADR-0019 (metadata source and corpus size only)
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The demo needs a corpus that is interesting to read, rich enough to filter meaningfully, and
legal to redistribute. Scraping a live site at seed time would make the demo depend on network
availability and on someone else's rate limits. The audience for this repository is developers,
who tend to find video game data more memorable than generic documentation.

## Decision

- Corpus domain: **video games**, `entertainment`.
- Content: 40–50 English Wikipedia articles, snapshotted to `corpus/games.jsonl` and committed.
- Text: Wikipedia, licensed **CC BY-SA 4.0**. Attribution and article URLs live in
  `corpus/SOURCES.md`; the license text lives in `corpus/LICENSE`.
- Metadata: genre, platform, release year, developer, publisher, and series come from **Wikidata**
  (**CC0**), which keeps the structured fields free of the article license.
- Sections kept per article: Gameplay, Plot, Development, Release, Reception, Legacy. They map
  naturally to chunks and produce realistic retrieval variety.
- Filters exposed by the API: `genre`, `platform`, `year`, `developer`.
- Size target: 400–600 chunks after chunking.
- `scripts/build-corpus.ts` regenerates the snapshot; the committed JSONL makes seeding offline.

## Consequences

- The repository redistributes CC BY-SA text, so attribution and share-alike must stay intact.
  `corpus/SOURCES.md` is not optional documentation.
- The corpus is a snapshot: Wikipedia keeps changing, the committed file does not. That is
  deliberate for reproducibility and must be stated in the README.
- Factual metadata can disagree with the article snapshot (Wikidata evolves independently).
  The generator records the Wikidata revision date.
