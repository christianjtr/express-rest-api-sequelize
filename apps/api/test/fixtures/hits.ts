import type { Chunk, SearchHit } from '../../src/core/types.ts';

export function makeChunk(overrides: Partial<Chunk> = {}): Chunk {
  return {
    id: 'portal-2:gameplay:1',
    documentId: 'portal-2',
    title: 'Portal 2',
    url: 'https://en.wikipedia.org/wiki/Portal_2',
    section: 'Gameplay',
    position: 1,
    text: 'Portal 2 is a puzzle game.',
    metadata: { genre: 'Puzzle', platform: 'PC', year: 2011, developer: 'Valve' },
    ...overrides,
  };
}

export function makeHit(overrides: Partial<SearchHit> = {}): SearchHit {
  return { rank: 1, score: 0.9, chunk: makeChunk(), ...overrides };
}
