# Corpus

A snapshot of 48 video game articles, committed so the demo seeds offline and reproducibly.

## Files

| File | Contents |
| --- | --- |
| `games.jsonl` | one JSON object per game, 1.6 MB, 48 lines |
| `SOURCES.md` | article URLs, retrieval date, attribution |
| `LICENSE` | CC BY-SA 4.0 legal code for the article content |

Regenerate with `pnpm corpus` from the repository root. The build script lives at
`apps/api/scripts/build-corpus.ts` and fetches from Wikipedia.

## Record shape

```json
{
  "id": "portal",
  "title": "Portal (video game)",
  "url": "https://en.wikipedia.org/wiki/Portal_(video_game)",
  "metadata": {
    "genre": "Puzzle",
    "platform": "PC",
    "year": 2007,
    "developer": "Valve",
    "publisher": "Valve",
    "series": "Portal"
  },
  "sections": [
    { "heading": "Overview", "text": "..." },
    { "heading": "Gameplay", "text": "..." }
  ],
  "retrievedAt": "2026-12-02"
}
```

`id` is the slug used by every store, so the three flavors share document identifiers.

## Sections

Only these headings are kept; everything else is dropped:

`Overview`, `Gameplay`, `Plot`, `Development`, `Release`, `Reception`, `Legacy`

Subheadings are folded into their parent section, and the article lead becomes `Overview`.
Coverage across the 48 articles: Gameplay 48, Reception 47, Development 45, Plot 42, Legacy 39,
Release 37.

## Metadata

Genre, platform, year, developer, publisher, and series are curated in the build script and use
one vocabulary: 17 genres, 15 platforms, years 1972–2023, 33 developers. Every article has genre,
platform, year, and developer; publisher and series are optional.

Wikidata was not used at build time: its claim order is arbitrary and many games lack a platform
or series claim. See [ADR 0019](../memory/adrs/0019-corpus-snapshot-metadata.md).

## Size

About 1.6M characters of text, which becomes **2,258 chunks** at the default 900-character chunk
size. That size fits the embedder's 256-token window.

## Licensing

- Article text: Wikipedia, **CC BY-SA 4.0**. Attribution is mandatory and lives in `SOURCES.md`.
- Structured metadata: facts curated from the articles and Wikidata; facts are not copyrightable.
- The snapshot is frozen; Wikipedia keeps changing. Re-run the builder and commit the result if a
  refresh is intended.

See [ADR 0003](../memory/adrs/0003-games-corpus-and-licensing.md) for the corpus decision and
[ADR 0019](../memory/adrs/0019-corpus-snapshot-metadata.md) for the metadata change.
