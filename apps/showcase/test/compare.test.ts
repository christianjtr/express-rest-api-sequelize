import assert from 'node:assert/strict';
import test from 'node:test';
import { compareStores } from '../src/compare.ts';
import type { ResultRow, StoreKey } from '../src/api.ts';

function row(documentId: string, rank: number): ResultRow {
  return {
    rank,
    score: 1 - rank / 10,
    title: documentId,
    section: 'Test',
    documentId,
    url: '#',
  };
}

function stores(
  postgres: ResultRow[],
  mongo = postgres,
  qdrant = postgres,
): Record<StoreKey, ResultRow[]> {
  return { postgres, mongo, qdrant };
}

test('reports the same top pick and full top-3 overlap', () => {
  const rows = [row('a', 1), row('b', 2), row('c', 3)];
  assert.deepEqual(compareStores(stores(rows)), {
    sameTop: true,
    sharedTop3: 3,
  });
});

test('reports different tops but a shared top-3', () => {
  const postgres = [row('a', 1), row('b', 2), row('c', 3)];
  const mongo = [row('b', 1), row('a', 2), row('c', 3)];
  const qdrant = [row('c', 1), row('a', 2), row('b', 3)];

  assert.deepEqual(compareStores(stores(postgres, mongo, qdrant)), {
    sameTop: false,
    sharedTop3: 3,
  });
});

test('reports no overlap when the stores disagree', () => {
  const postgres = [row('a', 1), row('b', 2), row('c', 3)];
  const mongo = [row('d', 1), row('e', 2), row('f', 3)];
  const qdrant = [row('g', 1), row('h', 2), row('i', 3)];

  assert.deepEqual(compareStores(stores(postgres, mongo, qdrant)), {
    sameTop: false,
    sharedTop3: 0,
  });
});

test('handles empty result sets', () => {
  assert.deepEqual(compareStores(stores([])), {
    sameTop: false,
    sharedTop3: 0,
  });
});
