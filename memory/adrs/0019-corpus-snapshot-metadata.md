# 0019. Corpus snapshot: curated metadata and full sections

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: ADR 0003 (metadata source and corpus size only)

## Context

ADR 0003 expected metadata to be fetched from Wikidata (CC0) and a corpus of 400–600 chunks.
Building the snapshot against 48 articles showed both assumptions were wrong in practice:

- 20 of 48 games have no `P400` (platform) claim, and 45 of 48 have no `P179` (series) claim.
- Claim order is arbitrary, so "first claim" produced odd filter values such as `Linux` or
  `ZX Spectrum` for games better described by their main platform.
- Two titles (`Donkey Kong (video game)`, `Overwatch (video game)`) resolve to disambiguation
  pages, and the label vocabulary is inconsistent (`Microsoft Windows` vs `PC`,
  `psychological horror fiction` as a genre).
- The full article text is 1.6M characters. At the 900-character chunk size that fits the
  embedder's 256-token window, that is about 2.3k chunks, not 400–600.

Filtering by genre, platform, year, and developer is a core part of the demo. Incomplete or
arbitrary metadata would make the filter comparison unreliable.

## Decision

- The builder fetches **only article text** from Wikipedia, normalized to `Overview`,
  `Gameplay`, `Plot`, `Development`, `Release`, `Reception`, and `Legacy`.
- Metadata is **curated in `apps/api/scripts/build-corpus.ts`** for the 48 chosen games, with one
  consistent vocabulary: 17 genres, 15 platforms, years 1972–2023, 33 developers. Every article
  has `genre`, `platform`, `year`, and `developer`; `publisher` and `series` are optional.
- Full section text is kept. The snapshot lands at roughly 2.3k chunks, which is still small for
  all three engines.
- The metadata shape in `Chunk` does not change, so the `Store` port is unaffected.
- The build script rejects titles that resolve to disambiguation pages.

## Consequences

- Filters are complete and predictable, and the same query means the same thing in all flavors.
- The builder no longer depends on Wikidata availability or claim ordering.
- Adding or changing a game means editing the curated table. That is deliberate: metadata quality
  is now a reviewed input, not a runtime guess.
- Seed time grows to tens of seconds because 2.3k chunks are embedded with ONNX. Acceptable for a
  one-time local seed.
- ADR 0003's licensing decision still stands: article text is CC BY-SA 4.0, attribution lives in
  `corpus/SOURCES.md`, and the license text in `corpus/LICENSE`.
