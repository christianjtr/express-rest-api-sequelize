import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chunkArticle } from '../../src/core/chunker.ts';
import { FixtureEmbedder } from '../../src/core/fixture-embedder.ts';
import type {
  Chunk,
  CorpusArticle,
  EmbeddedChunk,
  SearchFilters,
  SearchHit,
  Store,
} from '../../src/core/types.ts';

export const articles: CorpusArticle[] = [
  {
    id: 'portal-2',
    title: 'Portal 2',
    url: 'https://en.wikipedia.org/wiki/Portal_2',
    metadata: { genre: 'Puzzle', platform: 'PC', year: 2011, developer: 'Valve' },
    sections: [
      {
        heading: 'Gameplay',
        text: 'Portal 2 is a puzzle game built around portals. The player solves test chambers with a portal gun.',
      },
      {
        heading: 'Development',
        text: 'Valve developed Portal 2 and released it in 2011. The team expanded the portal mechanics.',
      },
    ],
  },
  {
    id: 'super-mario-64',
    title: 'Super Mario 64',
    url: 'https://en.wikipedia.org/wiki/Super_Mario_64',
    metadata: { genre: 'Platformer', platform: 'Nintendo 64', year: 1996, developer: 'Nintendo' },
    sections: [
      {
        heading: 'Gameplay',
        text: 'Super Mario 64 is a platform game. Mario explores the castle and collects power stars.',
      },
      {
        heading: 'Development',
        text: 'Nintendo developed Super Mario 64 for the Nintendo 64 console in 1996.',
      },
    ],
  },
  {
    id: 'halo',
    title: 'Halo: Combat Evolved',
    url: 'https://en.wikipedia.org/wiki/Halo:_Combat_Evolved',
    metadata: { genre: 'First-person shooter', platform: 'Xbox', year: 2001, developer: 'Bungie' },
    sections: [
      {
        heading: 'Gameplay',
        text: 'Halo is a first-person shooter. The player fights the Covenant with human weapons.',
      },
      {
        heading: 'Development',
        text: 'Bungie developed Halo and released it in 2001 for the Xbox.',
      },
    ],
  },
];

export function describeStoreContract(name: string, create: () => Store): void {
  describe(`${name} store contract`, () => {
    const embedder = new FixtureEmbedder();
    let store: Store;
    let expectedChunks: Chunk[];
    let embedded: EmbeddedChunk[];

    beforeAll(async () => {
      store = create();
      await store.init();
      expectedChunks = articles.flatMap((article) => chunkArticle(article));
      const vectors = await embedder.embedBatch(expectedChunks.map((chunk) => chunk.text));
      embedded = expectedChunks.map((chunk, index) => ({
        ...chunk,
        vector: vectors[index] ?? [],
      }));
      await store.reset();
      await store.upsert(embedded);
    });

    afterAll(async () => {
      await store.close?.();
    });

    async function search(
      text: string,
      topK = 5,
      filters?: SearchFilters,
    ): Promise<SearchHit[]> {
      const vector = await embedder.embed(text);
      return store.search(filters ? { vector, topK, filters } : { vector, topK });
    }

    it('reports the seeded statistics', async () => {
      const stats = await store.stats();
      expect(stats.store).toBe(name);
      expect(stats.documents).toBe(articles.length);
      expect(stats.chunks).toBe(expectedChunks.length);
      expect(stats.dimensions).toBe(embedder.dimensions);
    });

    it('returns ranked hits without vectors', async () => {
      const hits = await search('portal gun test chambers', 5);

      expect(hits.length).toBeGreaterThan(0);
      expect(hits.length).toBeLessThanOrEqual(5);
      hits.forEach((hit, index) => {
        expect(hit.rank).toBe(index + 1);
        expect(hit.chunk).not.toHaveProperty('vector');
        expect(hit.chunk.id).toMatch(/^[a-z0-9-]+:[a-z0-9-]+:\d+$/);
      });
      for (let index = 1; index < hits.length; index++) {
        expect(hits[index - 1]!.score).toBeGreaterThanOrEqual(hits[index]!.score);
      }
    });

    it('ranks the exact chunk text first', async () => {
      const target = expectedChunks.find((chunk) => chunk.documentId === 'halo');
      expect(target).toBeDefined();

      const hits = await search(target!.text, 3);
      expect(hits[0]?.chunk.id).toBe(target!.id);
    });

    it('filters by genre', async () => {
      const hits = await search('game', 10, { genre: 'Puzzle' });
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.every((hit) => hit.chunk.documentId === 'portal-2')).toBe(true);
    });

    it('filters by platform', async () => {
      const hits = await search('game', 10, { platform: 'Nintendo 64' });
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.every((hit) => hit.chunk.documentId === 'super-mario-64')).toBe(true);
    });

    it('filters by year', async () => {
      const hits = await search('game', 10, { year: 2001 });
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.every((hit) => hit.chunk.documentId === 'halo')).toBe(true);
    });

    it('filters by developer', async () => {
      const hits = await search('game', 10, { developer: 'Valve' });
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.every((hit) => hit.chunk.documentId === 'portal-2')).toBe(true);
    });

    it('combines filters with AND', async () => {
      expect(await search('game', 10, { genre: 'Puzzle', developer: 'Bungie' })).toEqual([]);
      const hits = await search('game', 10, { genre: 'Puzzle', platform: 'PC', year: 2011 });
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.every((hit) => hit.chunk.documentId === 'portal-2')).toBe(true);
    });

    it('respects topK', async () => {
      expect(await search('game', 1)).toHaveLength(1);
      expect(await search('game', 2)).toHaveLength(2);
    });

    it('reassembles a document', async () => {
      const document = await store.getDocument('portal-2');

      expect(document).not.toBeNull();
      expect(document?.title).toBe('Portal 2');
      expect(document?.metadata).toEqual(articles[0]?.metadata);
      expect(document?.chunks).toHaveLength(2);
      expect(document?.chunks.every((chunk) => chunk.documentId === 'portal-2')).toBe(true);
    });

    it('returns null for an unknown document', async () => {
      expect(await store.getDocument('no-such-game')).toBeNull();
    });

    it('is idempotent when the same chunks are upserted twice', async () => {
      await store.upsert(embedded);

      const stats = await store.stats();
      expect(stats.chunks).toBe(expectedChunks.length);
      expect(stats.documents).toBe(articles.length);
    });

    it('empties the store on reset', async () => {
      await store.reset();

      const stats = await store.stats();
      expect(stats.chunks).toBe(0);
      expect(stats.documents).toBe(0);
      expect(await store.search({ vector: await embedder.embed('game'), topK: 5 })).toEqual([]);
    });
  });
}
