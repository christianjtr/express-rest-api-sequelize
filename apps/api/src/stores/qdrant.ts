import { createHash } from 'node:crypto';
import { QdrantClient } from '@qdrant/js-client-rest';
import type { Schemas } from '@qdrant/js-client-rest';
import type {
  ArticleMetadata,
  Chunk,
  Document,
  EmbeddedChunk,
  SearchFilters,
  SearchHit,
  SearchQuery,
  Store,
  StoreStats,
} from '../core/types.ts';

const DEFAULT_URL = 'http://localhost:6333';
const DEFAULT_COLLECTION = 'chunks';
const DIMENSIONS = 384;
const UPSERT_BATCH = 200;

// Qdrant point ids must be uint64 or UUID. Chunk ids are readable strings, so map them
// deterministically: the same chunk keeps the same point across re-seeds.
const DNS_NAMESPACE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';

export function toPointId(chunkId: string): string {
  const namespace = Buffer.from(DNS_NAMESPACE.replaceAll('-', ''), 'hex');
  const digest = createHash('sha1').update(namespace).update(chunkId).digest();
  const bytes = digest.subarray(0, 16);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x50;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

type Payload = Record<string, string | number>;

function toPayload(chunk: EmbeddedChunk): Payload {
  const payload: Payload = {
    id: chunk.id,
    documentId: chunk.documentId,
    title: chunk.title,
    url: chunk.url,
    section: chunk.section,
    position: chunk.position,
    text: chunk.text,
  };
  if (chunk.metadata.genre !== undefined) payload.genre = chunk.metadata.genre;
  if (chunk.metadata.platform !== undefined) payload.platform = chunk.metadata.platform;
  if (chunk.metadata.year !== undefined) payload.year = chunk.metadata.year;
  if (chunk.metadata.developer !== undefined) payload.developer = chunk.metadata.developer;
  return payload;
}

function toMetadata(payload: Record<string, unknown>): ArticleMetadata {
  const metadata: ArticleMetadata = {};
  if (typeof payload.genre === 'string') metadata.genre = payload.genre;
  if (typeof payload.platform === 'string') metadata.platform = payload.platform;
  if (typeof payload.year === 'number') metadata.year = payload.year;
  if (typeof payload.developer === 'string') metadata.developer = payload.developer;
  return metadata;
}

function toChunk(payload: Record<string, unknown> | null | undefined): Chunk {
  const data = payload ?? {};
  return {
    id: typeof data.id === 'string' ? data.id : '',
    documentId: typeof data.documentId === 'string' ? data.documentId : '',
    title: typeof data.title === 'string' ? data.title : '',
    url: typeof data.url === 'string' ? data.url : '',
    section: typeof data.section === 'string' ? data.section : '',
    position: typeof data.position === 'number' ? data.position : 0,
    text: typeof data.text === 'string' ? data.text : '',
    metadata: toMetadata(data),
  };
}

function toFilter(filters: SearchFilters | undefined): Schemas['Filter'] | undefined {
  if (!filters) return undefined;

  const must: Schemas['Condition'][] = [];
  if (filters.genre !== undefined) {
    must.push({ key: 'genre', match: { value: filters.genre } });
  }
  if (filters.platform !== undefined) {
    must.push({ key: 'platform', match: { value: filters.platform } });
  }
  if (filters.year !== undefined) {
    must.push({ key: 'year', match: { value: filters.year } });
  }
  if (filters.developer !== undefined) {
    must.push({ key: 'developer', match: { value: filters.developer } });
  }

  return must.length > 0 ? { must } : undefined;
}

export class QdrantStore implements Store {
  readonly #client: QdrantClient;
  readonly #collection: string;

  constructor(url: string = DEFAULT_URL, collection: string = DEFAULT_COLLECTION) {
    this.#client = new QdrantClient({ url });
    this.#collection = collection;
  }

  async init(): Promise<void> {
    const exists = await this.#client.collectionExists(this.#collection);
    if (!exists.exists) await this.#createCollection();
  }

  async #createCollection(): Promise<void> {
    await this.#client.createCollection(this.#collection, {
      vectors: { size: DIMENSIONS, distance: 'Cosine' },
    });

    const indexes: [string, 'keyword' | 'integer'][] = [
      ['documentId', 'keyword'],
      ['genre', 'keyword'],
      ['platform', 'keyword'],
      ['developer', 'keyword'],
      ['year', 'integer'],
    ];
    for (const [field_name, field_schema] of indexes) {
      await this.#client.createPayloadIndex(this.#collection, {
        field_name,
        field_schema,
        wait: true,
      });
    }
  }

  async reset(): Promise<void> {
    await this.#client.deleteCollection(this.#collection);
    await this.#createCollection();
  }

  async upsert(chunks: EmbeddedChunk[]): Promise<void> {
    for (let offset = 0; offset < chunks.length; offset += UPSERT_BATCH) {
      const batch = chunks.slice(offset, offset + UPSERT_BATCH);
      await this.#client.upsert(this.#collection, {
        wait: true,
        points: batch.map((chunk) => ({
          id: toPointId(chunk.id),
          vector: chunk.vector,
          payload: toPayload(chunk),
        })),
      });
    }
  }

  async search(query: SearchQuery): Promise<SearchHit[]> {
    const filter = toFilter(query.filters);
    const response = await this.#client.query(this.#collection, {
      query: query.vector,
      limit: query.topK,
      with_payload: true,
      with_vector: false,
      ...(filter ? { filter } : {}),
    });

    return response.points.map((point, index) => ({
      rank: index + 1,
      score: point.score,
      chunk: toChunk(point.payload),
    }));
  }

  async getDocument(id: string): Promise<Document | null> {
    const { points } = await this.#client.scroll(this.#collection, {
      filter: { must: [{ key: 'documentId', match: { value: id } }] },
      limit: 1000,
      with_payload: true,
      with_vector: false,
    });

    const chunks = points
      .map((point) => toChunk(point.payload))
      .sort((left, right) => left.position - right.position || left.id.localeCompare(right.id));
    const first = chunks[0];
    if (!first) return null;

    return {
      id: first.documentId,
      title: first.title,
      url: first.url,
      metadata: first.metadata,
      chunks,
    };
  }

  async stats(): Promise<StoreStats> {
    const [count, documents, info] = await Promise.all([
      this.#client.count(this.#collection, { exact: true }),
      this.#client.facet(this.#collection, { key: 'documentId', limit: 1000, exact: true }),
      this.#client.getCollection(this.#collection),
    ]);

    const vectors = info.config.params.vectors;
    const size = vectors && 'size' in vectors ? vectors.size : undefined;
    const dimensions = typeof size === 'number' ? size : 0;

    return {
      store: 'qdrant',
      documents: documents.hits.length,
      chunks: count.count,
      dimensions,
    };
  }
}

export function createQdrantStore(
  url: string = process.env.QDRANT_URL ?? DEFAULT_URL,
  collection: string = process.env.QDRANT_COLLECTION ?? DEFAULT_COLLECTION,
): QdrantStore {
  return new QdrantStore(url, collection);
}
