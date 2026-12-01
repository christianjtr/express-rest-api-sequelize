import { describe, expect, it } from 'vitest';
import { chunkArticle, slugify, splitText } from '../../src/core/chunker.ts';
import type { CorpusArticle } from '../../src/core/types.ts';

const article: CorpusArticle = {
  id: 'portal-2',
  title: 'Portal 2',
  url: 'https://en.wikipedia.org/wiki/Portal_2',
  metadata: { genre: 'Puzzle', platform: 'PC', year: 2011, developer: 'Valve' },
  sections: [
    {
      heading: 'Gameplay',
      text: 'Portal 2 is a puzzle game. The player solves test chambers.\n\nThe portal gun creates two linked portals.',
    },
    { heading: 'Reception', text: 'The game received critical acclaim.' },
  ],
};

describe('slugify', () => {
  it('turns a heading into a stable slug', () => {
    expect(slugify('Gameplay and Plot!')).toBe('gameplay-and-plot');
    expect(slugify('  Development  ')).toBe('development');
  });

  it('falls back to body when there is nothing left', () => {
    expect(slugify('***')).toBe('body');
  });
});

describe('chunkArticle', () => {
  it('builds one chunk per section with deterministic ids', () => {
    const chunks = chunkArticle(article);

    expect(chunks.map((chunk) => chunk.id)).toEqual([
      'portal-2:gameplay:1',
      'portal-2:reception:1',
    ]);
    expect(chunks.map((chunk) => chunk.section)).toEqual(['Gameplay', 'Reception']);
    expect(chunks.map((chunk) => chunk.position)).toEqual([1, 1]);
  });

  it('carries the article metadata into every chunk', () => {
    const [first] = chunkArticle(article);

    expect(first?.documentId).toBe('portal-2');
    expect(first?.title).toBe('Portal 2');
    expect(first?.metadata).toEqual({
      genre: 'Puzzle',
      platform: 'PC',
      year: 2011,
      developer: 'Valve',
    });
  });

  it('skips sections that are empty after normalization', () => {
    const chunks = chunkArticle({
      ...article,
      sections: [{ heading: 'Plot', text: '   \n\n  ' }],
    });

    expect(chunks).toEqual([]);
  });

  it('keeps positions per section, not per article', () => {
    const paragraph =
      'Alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november.';
    const chunks = chunkArticle(
      {
        ...article,
        sections: [{ heading: 'Gameplay', text: `${paragraph}\n\n${paragraph}` }],
      },
      { maxChars: 120, overlapChars: 0 },
    );

    expect(chunks.map((chunk) => chunk.position)).toEqual([1, 2]);
  });
});

describe('splitText', () => {
  it('never returns a chunk longer than maxChars', () => {
    const text = Array.from(
      { length: 40 },
      (_, index) => `Sentence number ${index} is here.`,
    ).join(' ');
    const chunks = splitText(text, { maxChars: 200, overlapChars: 50 });

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(200);
    }
  });

  it('repeats the tail of the previous chunk as overlap', () => {
    const text = [
      'Alpha bravo charlie delta echo foxtrot.',
      'Golf hotel india juliet kilo lima mike.',
      'November oscar papa quebec romeo sierra.',
      'Tango uniform victor whiskey xray yankee.',
    ].join('\n\n');
    const chunks = splitText(text, { maxChars: 130, overlapChars: 30 });

    expect(chunks).toHaveLength(2);
    const overlap = chunks[1]?.split('\n\n')[0] ?? '';
    expect(overlap.length).toBeGreaterThan(0);
    expect(chunks[0]?.endsWith(overlap)).toBe(true);
  });

  it('does not overlap when overlapChars is zero', () => {
    const paragraphs = [
      'Alpha bravo charlie delta echo foxtrot.',
      'Golf hotel india juliet kilo lima mike.',
      'November oscar papa quebec romeo sierra.',
      'Tango uniform victor whiskey xray yankee.',
    ];
    const chunks = splitText(paragraphs.join('\n\n'), { maxChars: 100, overlapChars: 0 });

    expect(chunks).toEqual([`${paragraphs[0]}\n\n${paragraphs[1]}`, `${paragraphs[2]}\n\n${paragraphs[3]}`]);
  });

  it('hard-splits a paragraph that has no sentence breaks', () => {
    const chunks = splitText('x'.repeat(500), { maxChars: 200, overlapChars: 50 });

    expect(chunks).toHaveLength(3);
    for (const chunk of chunks) {
      expect(chunk.replace(/\n\n/g, '')).toMatch(/^x+$/);
      expect(chunk.length).toBeLessThanOrEqual(200);
    }
    expect(chunks.join('').replace(/\n\n/g, '').length).toBeGreaterThanOrEqual(500);
  });

  it('normalizes whitespace and drops empty input', () => {
    expect(splitText('  alpha\tbravo\r\n\r\n\r\ncharlie  ')).toEqual(['alpha bravo\n\ncharlie']);
    expect(splitText('   ')).toEqual([]);
  });
});
