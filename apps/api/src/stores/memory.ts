import type {
  Chunk,
  Document,
  EmbeddedChunk,
  SearchFilters,
  SearchHit,
  SearchQuery,
  Store,
  StoreStats,
} from '../core/types.ts';

function cosine(left: number[], right: number[]): number {
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index++) {
    const a = left[index] ?? 0;
    const b = right[index] ?? 0;
    dot += a * b;
    leftNorm += a * a;
    rightNorm += b * b;
  }
  if (leftNorm === 0 || rightNorm === 0) return 0;
  return dot / Math.sqrt(leftNorm * rightNorm);
}

function matches(chunk: Chunk, filters: SearchFilters | undefined): boolean {
  if (!filters) return true;
  if (filters.genre !== undefined && chunk.metadata.genre !== filters.genre) return false;
  if (filters.platform !== undefined && chunk.metadata.platform !== filters.platform) return false;
  if (filters.year !== undefined && chunk.metadata.year !== filters.year) return false;
  if (filters.developer !== undefined && chunk.metadata.developer !== filters.developer) {
    return false;
  }
  return true;
}

function withoutVector(embedded: EmbeddedChunk): Chunk {
  const { vector: _vector, ...chunk } = embedded;
  return chunk;
}

export class MemoryStore implements Store {
  readonly #chunks = new Map<string, EmbeddedChunk>();

  async init(): Promise<void> {}

  async reset(): Promise<void> {
    this.#chunks.clear();
  }

  async upsert(chunks: EmbeddedChunk[]): Promise<void> {
    for (const chunk of chunks) this.#chunks.set(chunk.id, chunk);
  }

  async search(query: SearchQuery): Promise<SearchHit[]> {
    return [...this.#chunks.values()]
      .filter((chunk) => matches(chunk, query.filters))
      .map((chunk) => ({ chunk, score: cosine(query.vector, chunk.vector) }))
      .sort((left, right) => right.score - left.score)
      .slice(0, query.topK)
      .map(({ chunk, score }, index) => ({ rank: index + 1, score, chunk: withoutVector(chunk) }));
  }

  async getDocument(id: string): Promise<Document | null> {
    const chunks = [...this.#chunks.values()]
      .filter((chunk) => chunk.documentId === id)
      .map(withoutVector);
    const first = chunks[0];
    if (!first) return null;
    return {
      id: first.documentId,
      title: first.title,
      url: first.url,
      metadata: first.metadata,
      chunks,
    };
  }

  async stats(): Promise<StoreStats> {
    const first = this.#chunks.values().next().value;
    return {
      store: 'memory',
      documents: new Set([...this.#chunks.values()].map((chunk) => chunk.documentId)).size,
      chunks: this.#chunks.size,
      dimensions: first?.vector.length ?? 0,
    };
  }
}

export function createMemoryStore(): MemoryStore {
  return new MemoryStore();
}
