import { describe, expect, it } from 'vitest';
import type { Embedder } from '../../src/core/embedder.ts';
import type { CorpusArticle } from '../../src/core/types.ts';
import { seedStore } from '../../src/seed.ts';
import { createMemoryStore } from '../../src/stores/memory.ts';

const article: CorpusArticle = {
  id: 'long-article',
  title: 'Long article',
  url: 'https://example.com/long-article',
  metadata: {},
  sections: Array.from({ length: 17 }, (_, index) => ({
    heading: `Section ${index + 1}`,
    text: 'x'.repeat(800),
  })),
};

describe('seedStore', () => {
  it('embeds every chunk in bounded batches', async () => {
    const batchSizes: number[] = [];
    const embedder: Embedder = {
      name: 'fake',
      dimensions: 384,
      embed: async () => Array.from({ length: 384 }, () => 0),
      embedBatch: async (texts) => {
        batchSizes.push(texts.length);
        return texts.map(() => Array.from({ length: 384 }, () => 0));
      },
    };
    const store = createMemoryStore();

    const count = await seedStore(store, embedder, [article]);

    expect(count).toBe(17);
    expect(batchSizes).toEqual([16, 1]);
    expect((await store.stats()).chunks).toBe(17);
  });
});
