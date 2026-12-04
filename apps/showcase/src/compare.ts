import type { ResultRow, StoreKey } from './api.ts';

export interface Agreement {
  sameTop: boolean;
  sharedTop3: number;
}

/**
 * Compares what the three stores returned for the same query. Only document ids are used:
 * scores are store-native and rank is the cross-store signal (ADR 0006).
 */
export function compareStores(
  results: Record<StoreKey, ResultRow[]>,
): Agreement {
  const lists = Object.values(results);
  const tops = lists.map((rows) => rows[0]?.documentId).filter(Boolean);
  const sameTop =
    tops.length === lists.length && tops.every((id) => id === tops[0]);

  const top3 = lists.map(
    (rows) => new Set(rows.slice(0, 3).map((row) => row.documentId)),
  );
  const sharedTop3 =
    top3[0] === undefined
      ? 0
      : [...top3[0]].filter((id) => top3.every((set) => set.has(id))).length;

  return { sameTop, sharedTop3 };
}
