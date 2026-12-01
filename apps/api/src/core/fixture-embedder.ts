import type { Embedder } from './embedder.ts';
import { tokenize } from './text.ts';

const DEFAULT_DIMENSIONS = 384;

function hashToken(token: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < token.length; index++) {
    hash ^= token.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

export function normalizeVector(vector: number[]): number[] {
  const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
  return magnitude === 0 ? vector : vector.map((value) => value / magnitude);
}

/**
 * Deterministic bag-of-words embedder for tests and CI. It is not semantically
 * meaningful, but shared words produce a higher cosine similarity, which is
 * enough to exercise retrieval without downloading a model.
 */
export class FixtureEmbedder implements Embedder {
  readonly name = 'fixture';
  readonly dimensions: number;

  constructor(dimensions = DEFAULT_DIMENSIONS) {
    this.dimensions = dimensions;
  }

  async embed(text: string): Promise<number[]> {
    return this.embedSync(text);
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    return texts.map((text) => this.embedSync(text));
  }

  embedSync(text: string): number[] {
    const vector = new Array<number>(this.dimensions).fill(0);
    for (const token of tokenize(text)) {
      const index = hashToken(token) % this.dimensions;
      vector[index] = (vector[index] ?? 0) + 1;
    }
    return normalizeVector(vector);
  }
}
