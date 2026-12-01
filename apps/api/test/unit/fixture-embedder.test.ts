import { describe, expect, it } from 'vitest';
import { createEmbedder } from '../../src/core/embedder.ts';
import { FixtureEmbedder } from '../../src/core/fixture-embedder.ts';

function cosine(left: number[], right: number[]): number {
  return left.reduce((sum, value, index) => sum + value * (right[index] ?? 0), 0);
}

describe('FixtureEmbedder', () => {
  const embedder = new FixtureEmbedder();

  it('reports the expected name and dimensions', () => {
    expect(embedder.name).toBe('fixture');
    expect(embedder.dimensions).toBe(384);
  });

  it('is deterministic for the same text', async () => {
    const first = await embedder.embed('Portal 2 is a puzzle game.');
    const second = await embedder.embed('Portal 2 is a puzzle game.');

    expect(first).toEqual(second);
  });

  it('returns a unit-length vector', async () => {
    const vector = await embedder.embed('Portal 2 is a puzzle game.');

    expect(vector).toHaveLength(384);
    expect(Math.hypot(...vector)).toBeCloseTo(1, 10);
  });

  it('scores shared words higher than unrelated text', async () => {
    const query = await embedder.embed('portal gun puzzle');
    const related = await embedder.embed('The portal gun solves every puzzle.');
    const unrelated = await embedder.embed('Racing cars brake before the corner.');

    expect(cosine(query, related)).toBeGreaterThan(cosine(query, unrelated));
  });

  it('returns a zero vector for text without tokens', async () => {
    const vector = await embedder.embed('   ...   ');

    expect(vector).toHaveLength(384);
    expect(vector.every((value) => value === 0)).toBe(true);
  });

  it('embeds a batch in order', async () => {
    const texts = ['first text', 'second text', 'third text'];
    const batch = await embedder.embedBatch(texts);

    expect(batch).toEqual(await Promise.all(texts.map((text) => embedder.embed(text))));
  });

  it('honors a custom dimension count', async () => {
    const small = new FixtureEmbedder(64);

    expect(await small.embed('portal')).toHaveLength(64);
  });
});

describe('createEmbedder', () => {
  it('builds the fixture embedder without loading the ONNX model', async () => {
    const built = await createEmbedder({ kind: 'fixture' });

    expect(built.name).toBe('fixture');
    expect(await built.embed('portal')).toHaveLength(384);
  });
});
