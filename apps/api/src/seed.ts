import { chunkArticle } from './core/chunker.ts';
import type { Embedder } from './core/embedder.ts';
import type { CorpusArticle, EmbeddedChunk, Store } from './core/types.ts';

export async function seedStore(
  store: Store,
  embedder: Embedder,
  articles: CorpusArticle[],
): Promise<number> {
  const chunks = articles.flatMap((article) => chunkArticle(article));
  const vectors = await embedder.embedBatch(chunks.map((chunk) => chunk.text));
  const embedded: EmbeddedChunk[] = chunks.map((chunk, index) => ({
    ...chunk,
    vector: vectors[index] ?? [],
  }));

  await store.reset();
  await store.upsert(embedded);
  return embedded.length;
}
