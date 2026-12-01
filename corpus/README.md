# Corpus

A snapshot of video game articles, committed so the demo seeds offline and reproducibly.

## Files

| File | Status | Contents |
| --- | --- | --- |
| `games.jsonl` | with the snapshot | one JSON object per game |
| `SOURCES.md` | with the snapshot | article URLs, retrieval date, attribution |
| `LICENSE` | with the snapshot | CC BY-SA 4.0 text for the article content |

## Record shape

```json
{
  "id": "portal-2",
  "title": "Portal 2",
  "url": "https://en.wikipedia.org/wiki/Portal_2",
  "metadata": {
    "genre": "Puzzle",
    "platform": "PC",
    "year": 2011,
    "developer": "Valve",
    "publisher": "Valve",
    "series": "Portal"
  },
  "sections": [
    { "heading": "Gameplay", "text": "..." },
    { "heading": "Plot", "text": "..." }
  ],
  "retrievedAt": "2026-12-02",
  "wikidataRevision": "2026-12-02"
}
```

`id` is the slug used by every store, so the three flavors share document identifiers.

## Licensing

- Article text: Wikipedia, **CC BY-SA 4.0**. Attribution is mandatory and lives in `SOURCES.md`.
- Structured metadata: Wikidata, **CC0**.
- The snapshot is frozen; Wikipedia keeps changing. Regenerate with `scripts/build-corpus.ts` when
  a refresh is intended, and update `SOURCES.md` in the same change.

See [ADR 0003](../memory/adrs/0003-games-corpus-and-licensing.md).
