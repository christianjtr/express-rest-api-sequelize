import { describe, expect, it } from 'vitest';
import { extractiveAnswer } from '../../src/core/answer.ts';
import { makeChunk, makeHit } from '../fixtures/hits.ts';

describe('extractiveAnswer', () => {
  it('returns an empty answer when there are no hits', () => {
    expect(extractiveAnswer('anything', [])).toEqual({ answer: '', citations: [] });
  });

  it('picks the sentence with the most query overlap', () => {
    const hit = makeHit({
      chunk: makeChunk({
        text: 'Portal 2 is a puzzle game. It was developed by Valve. The co-op mode is separate.',
      }),
    });

    const result = extractiveAnswer('which company developed it', [hit], { maxSentences: 1 });

    expect(result.answer).toBe('It was developed by Valve.');
  });

  it('orders the chosen sentences by rank, not by score', () => {
    const hits = [
      makeHit({
        rank: 1,
        chunk: makeChunk({ id: 'a:gameplay:1', text: 'A sentence about portals.' }),
      }),
      makeHit({
        rank: 2,
        chunk: makeChunk({ id: 'b:gameplay:1', text: 'Portal portal portal everywhere.' }),
      }),
    ];

    const result = extractiveAnswer('portal', hits, { maxSentences: 2 });

    expect(result.answer).toBe('A sentence about portals. Portal portal portal everywhere.');
  });

  it('lists one citation per chunk, in reading order, with the original rank', () => {
    const first = makeChunk({ id: 'portal-2:gameplay:1', section: 'Gameplay' });
    const second = makeChunk({
      id: 'portal-2:reception:1',
      documentId: 'portal-2',
      section: 'Reception',
      text: 'Portal 2 received critical acclaim.',
    });
    const hits = [
      makeHit({ rank: 1, chunk: first }),
      makeHit({ rank: 2, chunk: first }),
      makeHit({ rank: 3, chunk: second }),
    ];

    const result = extractiveAnswer('portal', hits, { maxSentences: 3 });

    expect(result.citations).toEqual([
      {
        documentId: 'portal-2',
        title: 'Portal 2',
        url: 'https://en.wikipedia.org/wiki/Portal_2',
        section: 'Gameplay',
        rank: 1,
      },
      {
        documentId: 'portal-2',
        title: 'Portal 2',
        url: 'https://en.wikipedia.org/wiki/Portal_2',
        section: 'Reception',
        rank: 3,
      },
    ]);
  });

  it('only reads the top maxChunks hits', () => {
    const hits = [
      makeHit({ rank: 1, chunk: makeChunk({ id: 'a:x:1', text: 'First chunk about nothing.' }) }),
      makeHit({ rank: 2, chunk: makeChunk({ id: 'b:x:1', text: 'Second chunk about portals.' }) }),
    ];

    const result = extractiveAnswer('portal', hits, { maxChunks: 1, maxSentences: 5 });

    expect(result.answer).toBe('First chunk about nothing.');
    expect(result.citations.map((citation) => citation.rank)).toEqual([1]);
  });

  it('falls back to the first sentences when nothing matches the query', () => {
    const hit = makeHit({ chunk: makeChunk({ text: 'Alpha beta. Gamma delta.' }) });

    const result = extractiveAnswer('zzz', [hit], { maxSentences: 1 });

    expect(result.answer).toBe('Alpha beta.');
  });
});
