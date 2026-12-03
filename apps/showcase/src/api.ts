export type StoreKey = 'postgres' | 'mongo' | 'qdrant';

export interface StoreInfo {
  key: StoreKey;
  name: string;
  flavor: string;
  port: number;
}

export interface ResultRow {
  rank: number;
  score: number;
  title: string;
  section: string;
  documentId: string;
  url: string;
}

export const SAMPLE_QUERY = 'Which games did Nintendo develop?';

export const STORES: StoreInfo[] = [
  { key: 'postgres', name: 'PostgreSQL', flavor: 'pgvector · cosine', port: 3001 },
  { key: 'mongo', name: 'MongoDB', flavor: 'Atlas Local · $vectorSearch', port: 3002 },
  { key: 'qdrant', name: 'Qdrant', flavor: 'cosine · payload filter', port: 3003 },
];

const WIKIPEDIA = 'https://en.wikipedia.org/wiki';

/**
 * Committed sample so the retrieval scene explains itself without Docker.
 * Scores are deliberately different per store: they are native, not comparable.
 */
export const RECORDED: Record<StoreKey, ResultRow[]> = {
  postgres: [
    { rank: 1, score: 0.8412, title: 'Super Mario Bros.', section: 'Overview', documentId: 'super-mario-bros', url: `${WIKIPEDIA}/Super_Mario_Bros.` },
    { rank: 2, score: 0.832, title: 'The Legend of Zelda: Breath of the Wild', section: 'Gameplay', documentId: 'the-legend-of-zelda-breath-of-the-wild', url: `${WIKIPEDIA}/The_Legend_of_Zelda:_Breath_of_the_Wild` },
    { rank: 3, score: 0.8187, title: 'Super Mario 64', section: 'Gameplay', documentId: 'super-mario-64', url: `${WIKIPEDIA}/Super_Mario_64` },
    { rank: 4, score: 0.7954, title: 'Animal Crossing: New Horizons', section: 'Development', documentId: 'animal-crossing-new-horizons', url: `${WIKIPEDIA}/Animal_Crossing:_New_Horizons` },
    { rank: 5, score: 0.7811, title: 'Donkey Kong', section: 'Gameplay', documentId: 'donkey-kong', url: `${WIKIPEDIA}/Donkey_Kong_(1981_video_game)` },
  ],
  mongo: [
    { rank: 1, score: 0.9345, title: 'Super Mario Bros.', section: 'Overview', documentId: 'super-mario-bros', url: `${WIKIPEDIA}/Super_Mario_Bros.` },
    { rank: 2, score: 0.9271, title: 'The Legend of Zelda: Breath of the Wild', section: 'Gameplay', documentId: 'the-legend-of-zelda-breath-of-the-wild', url: `${WIKIPEDIA}/The_Legend_of_Zelda:_Breath_of_the_Wild` },
    { rank: 3, score: 0.9156, title: 'Super Mario 64', section: 'Gameplay', documentId: 'super-mario-64', url: `${WIKIPEDIA}/Super_Mario_64` },
    { rank: 4, score: 0.8902, title: 'Animal Crossing: New Horizons', section: 'Development', documentId: 'animal-crossing-new-horizons', url: `${WIKIPEDIA}/Animal_Crossing:_New_Horizons` },
    { rank: 5, score: 0.8744, title: 'Donkey Kong', section: 'Gameplay', documentId: 'donkey-kong', url: `${WIKIPEDIA}/Donkey_Kong_(1981_video_game)` },
  ],
  qdrant: [
    { rank: 1, score: 0.9021, title: 'Super Mario Bros.', section: 'Overview', documentId: 'super-mario-bros', url: `${WIKIPEDIA}/Super_Mario_Bros.` },
    { rank: 2, score: 0.8944, title: 'The Legend of Zelda: Breath of the Wild', section: 'Gameplay', documentId: 'the-legend-of-zelda-breath-of-the-wild', url: `${WIKIPEDIA}/The_Legend_of_Zelda:_Breath_of_the_Wild` },
    { rank: 3, score: 0.8812, title: 'Super Mario 64', section: 'Gameplay', documentId: 'super-mario-64', url: `${WIKIPEDIA}/Super_Mario_64` },
    { rank: 4, score: 0.8607, title: 'Animal Crossing: New Horizons', section: 'Development', documentId: 'animal-crossing-new-horizons', url: `${WIKIPEDIA}/Animal_Crossing:_New_Horizons` },
    { rank: 5, score: 0.8451, title: 'Donkey Kong', section: 'Gameplay', documentId: 'donkey-kong', url: `${WIKIPEDIA}/Donkey_Kong_(1981_video_game)` },
  ],
};

interface RawHit {
  rank?: unknown;
  score?: unknown;
  chunk?: {
    title?: unknown;
    section?: unknown;
    documentId?: unknown;
    url?: unknown;
  };
}

function toRow(hit: RawHit, index: number): ResultRow {
  const chunk = hit.chunk ?? {};
  return {
    rank: typeof hit.rank === 'number' ? hit.rank : index + 1,
    score: typeof hit.score === 'number' ? hit.score : 0,
    title: typeof chunk.title === 'string' ? chunk.title : 'Unknown',
    section: typeof chunk.section === 'string' ? chunk.section : '—',
    documentId: typeof chunk.documentId === 'string' ? chunk.documentId : '—',
    url: typeof chunk.url === 'string' ? chunk.url : '#',
  };
}

export async function searchStore(
  store: StoreInfo,
  query: string,
  timeoutMs = 2500,
): Promise<ResultRow[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`http://localhost:${store.port}/api/v1/search`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query, topK: 5 }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = (await response.json()) as { store?: unknown; hits?: unknown };
    if (payload.store !== store.key) {
      throw new Error(`Expected ${store.key}, got ${String(payload.store)}`);
    }
    if (!Array.isArray(payload.hits)) throw new Error('Malformed search response');
    return (payload.hits as RawHit[]).map(toRow);
  } finally {
    clearTimeout(timer);
  }
}
