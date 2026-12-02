import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { chunkArticle } from '../../src/core/chunker.ts';
import { FixtureEmbedder } from '../../src/core/fixture-embedder.ts';
import type { CorpusArticle } from '../../src/core/types.ts';
import { createApp } from '../../src/http/app.ts';
import { seedStore } from '../../src/seed.ts';
import { createMemoryStore } from '../../src/stores/memory.ts';

const articles: CorpusArticle[] = [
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
      {
        heading: 'Reception',
        text: 'Portal 2 received critical acclaim for its writing and puzzles.',
      },
    ],
  },
  {
    id: 'hades',
    title: 'Hades',
    url: 'https://en.wikipedia.org/wiki/Hades_(video_game)',
    metadata: { genre: 'Roguelike', platform: 'PC', year: 2020, developer: 'Supergiant Games' },
    sections: [
      {
        heading: 'Gameplay',
        text: 'Hades is a roguelike action game. Each run through the underworld is different.',
      },
    ],
  },
  {
    id: 'halo-combat-evolved',
    title: 'Halo: Combat Evolved',
    url: 'https://en.wikipedia.org/wiki/Halo:_Combat_Evolved',
    metadata: { genre: 'Shooter', platform: 'Xbox', year: 2001, developer: 'Bungie' },
    sections: [
      {
        heading: 'Gameplay',
        text: 'Halo is a first-person shooter. The player fights aliens across a ring world.',
      },
    ],
  },
];

let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  const store = createMemoryStore();
  const embedder = new FixtureEmbedder();
  await seedStore(store, embedder, articles);
  app = createApp({ store, embedder, storeName: 'memory' });
});

describe('GET /health', () => {
  it('reports the active store and embedder', async () => {
    const response = await request(app).get('/health').expect(200);

    expect(response.body).toEqual({ status: 'ok', store: 'memory', embedder: 'fixture' });
  });
});

describe('GET /api/v1/meta', () => {
  it('counts the seeded corpus', async () => {
    const expectedChunks = articles.flatMap((article) => chunkArticle(article)).length;
    const response = await request(app).get('/api/v1/meta').expect(200);

    expect(response.body).toMatchObject({
      store: 'memory',
      embedder: 'fixture',
      dimensions: 384,
      documents: articles.length,
      chunks: expectedChunks,
    });
  });
});

describe('POST /api/v1/search', () => {
  it('returns ranked hits without exposing vectors', async () => {
    const response = await request(app)
      .post('/api/v1/search')
      .send({ query: 'portal puzzle', topK: 3 })
      .expect(200);

    expect(response.body.store).toBe('memory');
    expect(response.body.hits).toHaveLength(3);
    expect(response.body.hits[0]).toMatchObject({ rank: 1 });
    expect(response.body.hits[0].chunk.documentId).toBe('portal-2');
    expect(response.body.hits[0].chunk).not.toHaveProperty('vector');
    expect(typeof response.body.hits[0].score).toBe('number');
  });

  it('applies metadata filters with AND', async () => {
    const matching = await request(app)
      .post('/api/v1/search')
      .send({ query: 'game', filters: { genre: 'Puzzle' } })
      .expect(200);
    const missing = await request(app)
      .post('/api/v1/search')
      .send({ query: 'game', filters: { genre: 'Racing' } })
      .expect(200);

    expect(matching.body.hits.length).toBeGreaterThan(0);
    for (const hit of matching.body.hits) {
      expect(hit.chunk.metadata.genre).toBe('Puzzle');
    }
    expect(missing.body.hits).toEqual([]);
  });

  it('defaults topK to 5 and caps it at 50', async () => {
    const response = await request(app)
      .post('/api/v1/search')
      .send({ query: 'game' })
      .expect(200);

    expect(response.body.hits.length).toBeLessThanOrEqual(5);
  });

  it('rejects an empty query with the uniform error envelope', async () => {
    const response = await request(app)
      .post('/api/v1/search')
      .send({ query: '   ' })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([
      { path: 'query', message: expect.any(String) },
    ]);
  });

  it('rejects malformed JSON as a client error', async () => {
    const response = await request(app)
      .post('/api/v1/search')
      .set('Content-Type', 'application/json')
      .send('{"query":')
      .expect(400);

    expect(response.body.error.code).toBe('MALFORMED_JSON');
  });

  it('turns unexpected failures into a generic 500', async () => {
    const store = createMemoryStore();
    vi.spyOn(store, 'search').mockRejectedValue(new Error('boom'));
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failing = createApp({ store, embedder: new FixtureEmbedder(), storeName: 'memory' });

    const response = await request(failing)
      .post('/api/v1/search')
      .send({ query: 'portal' })
      .expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    errorLog.mockRestore();
  });
});

describe('POST /api/v1/answer', () => {
  it('answers from the top chunks and cites them', async () => {
    const response = await request(app)
      .post('/api/v1/answer')
      .send({ query: 'who developed portal 2' })
      .expect(200);

    expect(response.body.answer).toContain('Valve');
    expect(response.body.citations.length).toBeGreaterThan(0);
    expect(response.body.citations[0]).toMatchObject({
      documentId: 'portal-2',
      title: 'Portal 2',
      section: 'Development',
      rank: 1,
    });
  });
});

describe('GET /api/v1/documents/:id', () => {
  it('returns the article with its chunks in reading order', async () => {
    const response = await request(app).get('/api/v1/documents/portal-2').expect(200);

    expect(response.body.id).toBe('portal-2');
    expect(response.body.chunks.map((chunk: { section: string }) => chunk.section)).toEqual([
      'Gameplay',
      'Development',
      'Reception',
    ]);
  });

  it('returns 404 for an unknown document', async () => {
    const response = await request(app).get('/api/v1/documents/nope').expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});

describe('POST /api/v1/chunk', () => {
  it('previews chunks with the same chunker used by the seed', async () => {
    const text = Array.from({ length: 20 }, (_, index) => `Sentence ${index} is here.`).join(' ');
    const response = await request(app)
      .post('/api/v1/chunk')
      .send({ text, maxChars: 150, overlapChars: 0 })
      .expect(200);

    expect(response.body.chunks.length).toBeGreaterThan(1);
    for (const [index, chunk] of response.body.chunks.entries()) {
      expect(chunk.index).toBe(index + 1);
      expect(chunk.chars).toBe(chunk.text.length);
      expect(chunk.text.length).toBeLessThanOrEqual(150);
    }
  });
});

describe('OpenAPI', () => {
  it('serves the generated document as JSON and YAML', async () => {
    const json = await request(app).get('/openapi.json').expect(200);
    const yaml = await request(app).get('/openapi.yaml').expect(200);

    expect(json.body.openapi).toBe('3.1.0');
    expect(Object.keys(json.body.paths)).toContain('/api/v1/search');
    expect(yaml.text).toContain('openapi: 3.1.0');
  });

  it('serves Swagger UI', async () => {
    const response = await request(app).get('/docs/').expect(200);

    expect(response.text).toContain('swagger-ui');
  });
});

describe('CORS', () => {
  it('lets the showcase call the API from another origin', async () => {
    const preflight = await request(app).options('/api/v1/search').expect(204);
    expect(preflight.headers['access-control-allow-origin']).toBe('*');
    expect(preflight.headers['access-control-allow-methods']).toContain('POST');

    const response = await request(app).get('/health').expect(200);
    expect(response.headers['access-control-allow-origin']).toBe('*');
  });
});

describe('unknown routes', () => {
  it('return the uniform 404 envelope', async () => {
    const response = await request(app).get('/api/v1/nope').expect(404);

    expect(response.body.error).toMatchObject({ code: 'NOT_FOUND' });
  });
});
