import assert from 'node:assert/strict';
import test from 'node:test';
import { RECORDED, STORES, searchStore, type StoreInfo } from '../src/api.ts';

const store = STORES[0] as StoreInfo;

function stubFetch(handler: () => Promise<Response>): () => void {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  return () => {
    globalThis.fetch = original;
  };
}

test('maps a search hit to a row', async () => {
  const restore = stubFetch(async () =>
    Response.json({
      store: store.key,
      hits: [
        {
          rank: 2,
          score: 0.5,
          chunk: {
            title: 'Portal 2',
            section: 'Gameplay',
            documentId: 'portal-2',
            url: 'https://example.test/portal-2',
          },
        },
      ],
    }),
  );

  try {
    assert.deepEqual(await searchStore(store, 'portal'), [
      {
        rank: 2,
        score: 0.5,
        title: 'Portal 2',
        section: 'Gameplay',
        documentId: 'portal-2',
        url: 'https://example.test/portal-2',
      },
    ]);
  } finally {
    restore();
  }
});

test('fills defaults for an unexpected hit shape', async () => {
  const restore = stubFetch(async () => Response.json({ store: store.key, hits: [{}] }));

  try {
    assert.deepEqual(await searchStore(store, 'portal'), [
      { rank: 1, score: 0, title: 'Unknown', section: '—', documentId: '—', url: '#' },
    ]);
  } finally {
    restore();
  }
});

test('rejects a response from another store so the caller can fall back', async () => {
  const restore = stubFetch(async () => Response.json({ store: 'memory', hits: [] }));

  try {
    await assert.rejects(searchStore(store, 'portal'), /Expected postgres, got memory/);
  } finally {
    restore();
  }
});

test('rejects a non-2xx response so the caller can fall back', async () => {
  const restore = stubFetch(async () => new Response('down', { status: 503 }));

  try {
    await assert.rejects(searchStore(store, 'portal'), /HTTP 503/);
  } finally {
    restore();
  }
});

test('every store has a recorded fallback', () => {
  for (const entry of STORES) {
    assert.ok(RECORDED[entry.key].length > 0, `${entry.key} needs a recorded sample`);
  }
});
