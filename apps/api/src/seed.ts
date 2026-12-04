import { chunkArticle } from './core/chunker.ts';
import type { Embedder } from './core/embedder.ts';
import type { CorpusArticle, EmbeddedChunk, Store } from './core/types.ts';

// all-MiniLM-L6-v2 attends over 256 tokens. One 2,258-chunk batch allocates several GB per
// attention tensor, so keep the forward passes small and sequential.
const EMBED_BATCH_SIZE = 16;

export async function seedStore(
  store: Store,
  embedder: Embedder,
  articles: CorpusArticle[],
): Promise<number> {
  const chunks = articles.flatMap((article) => chunkArticle(article));
  const vectors: number[][] = [];
  for (let start = 0; start < chunks.length; start += EMBED_BATCH_SIZE) {
    const texts = chunks.slice(start, start + EMBED_BATCH_SIZE).map((chunk) => chunk.text);
    vectors.push(...(await embedder.embedBatch(texts)));
  }
  const embedded: EmbeddedChunk[] = chunks.map((chunk, index) => ({
    ...chunk,
    vector: vectors[index] ?? [],
  }));

  await store.reset();
  await store.upsert(embedded);
  return embedded.length;
}
