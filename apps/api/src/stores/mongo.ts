import { MongoClient } from 'mongodb';
import type { AnyBulkWriteOperation, Collection, WithId } from 'mongodb';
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

const DEFAULT_URL = 'mongodb://localhost:27017/rag?directConnection=true';
const COLLECTION = 'chunks';
const INDEX_NAME = 'chunk_vector';
const DIMENSIONS = 384;
const UPSERT_BATCH = 500;
const INDEX_TIMEOUT_MS = 120_000;

// Any non-zero vector works for asking the index how many points it currently sees.
const UNIT_VECTOR = Array.from({ length: DIMENSIONS }, (_, index) => (index === 0 ? 1 : 0));

interface ChunkRow {
  _id: string;
  documentId: string;
  title: string;
  url: string;
  section: string;
  position: number;
  text: string;
  tags?: ArticleMetadata;
  embedding: number[];
}

// Enforced by the database, not by the adapter: a bad write fails at the boundary.
const DOCUMENT_SCHEMA = {
  $jsonSchema: {
    bsonType: 'object',
    required: [
      '_id',
      'documentId',
      'title',
      'url',
      'section',
      'position',
      'text',
      'tags',
      'embedding',
    ],
    properties: {
      _id: { bsonType: 'string', pattern: '^chunk:' },
      documentId: { bsonType: 'string' },
      title: { bsonType: 'string' },
      url: { bsonType: 'string' },
      section: { bsonType: 'string' },
      position: { bsonType: 'int', minimum: 1 },
      text: { bsonType: 'string' },
      tags: {
        bsonType: 'object',
        properties: {
          genre: { bsonType: 'string' },
          platform: { bsonType: 'string' },
          year: { bsonType: 'int', minimum: 1950, maximum: 2100 },
          developer: { bsonType: 'string' },
          publisher: { bsonType: 'string' },
          series: { bsonType: 'string' },
        },
      },
      // Vectors arrive as doubles and some values can be integral; "number" accepts both.
      embedding: {
        bsonType: 'array',
        minItems: DIMENSIONS,
        maxItems: DIMENSIONS,
        items: { bsonType: 'number' },
      },
    },
  },
};

const VALIDATION = {
  validator: DOCUMENT_SCHEMA,
  validationLevel: 'strict',
  validationAction: 'error',
} as const;

// Definition of the Atlas Vector Search index: one vector plus every filterable field.
const INDEX_DEFINITION = {
  fields: [
    { type: 'vector', path: 'embedding', numDimensions: DIMENSIONS, similarity: 'cosine' },
    { type: 'filter', path: 'documentId' },
    { type: 'filter', path: 'tags.genre' },
    { type: 'filter', path: 'tags.platform' },
    { type: 'filter', path: 'tags.year' },
    { type: 'filter', path: 'tags.developer' },
  ],
};

function toRow(chunk: EmbeddedChunk): ChunkRow {
  return {
    _id: `chunk:${chunk.id}`,
    documentId: chunk.documentId,
    title: chunk.title,
    url: chunk.url,
    section: chunk.section,
    position: chunk.position,
    text: chunk.text,
    tags: chunk.metadata,
    embedding: chunk.vector,
  };
}

export function toMongoFilter(
  filters: SearchFilters | undefined,
): Record<string, string | number> | undefined {
  if (!filters) return undefined;

  const filter: Record<string, string | number> = {};
  if (filters.genre !== undefined) filter['tags.genre'] = filters.genre;
  if (filters.platform !== undefined) filter['tags.platform'] = filters.platform;
  if (filters.year !== undefined) filter['tags.year'] = filters.year;
  if (filters.developer !== undefined) filter['tags.developer'] = filters.developer;
  return Object.keys(filter).length > 0 ? filter : undefined;
}

function toMetadata(tags: ArticleMetadata | undefined): ArticleMetadata {
  const metadata: ArticleMetadata = {};
  if (tags?.genre !== undefined) metadata.genre = tags.genre;
  if (tags?.platform !== undefined) metadata.platform = tags.platform;
  if (tags?.year !== undefined) metadata.year = tags.year;
  if (tags?.developer !== undefined) metadata.developer = tags.developer;
  return metadata;
}

function toChunk(row: ChunkRow): Chunk {
  return {
    id: row._id.replace(/^chunk:/, ''),
    documentId: row.documentId,
    title: row.title,
    url: row.url,
    section: row.section,
    position: row.position,
    text: row.text,
    metadata: toMetadata(row.tags),
  };
}

export class MongoStore implements Store {
  readonly #client: MongoClient;
  readonly #chunks: Collection<ChunkRow>;

  constructor(url: string = DEFAULT_URL) {
    this.#client = new MongoClient(url);
    this.#chunks = this.#client.db().collection<ChunkRow>(COLLECTION);
  }

  async init(): Promise<void> {
    await this.#client.connect();
    const existing = await this.#client
      .db()
      .listCollections({ name: COLLECTION }, { nameOnly: true })
      .toArray();
    if (existing.length === 0) await this.#client.db().createCollection(COLLECTION, VALIDATION);
    // collMod covers a collection created by an older version of this adapter.
    else await this.#client.db().command({ collMod: COLLECTION, ...VALIDATION });
    await this.#ensureIndex();
  }

  async #indexes(): Promise<{ name: string; status?: string; queryable?: boolean }[]> {
    // The driver types only expose `name`, but the server also reports status and queryable.
    return (await this.#chunks.listSearchIndexes().toArray()) as {
      name: string;
      status?: string;
      queryable?: boolean;
    }[];
  }

  async #ensureIndex(): Promise<void> {
    const existing = (await this.#indexes()).find((index) => index.name === INDEX_NAME);
    if (existing?.queryable === true) return;

    if (!existing) {
      await this.#chunks.createSearchIndex({
        name: INDEX_NAME,
        type: 'vectorSearch',
        definition: INDEX_DEFINITION,
      });
    }

    await this.#waitForIndex();
  }

  // Atlas Search indexes build asynchronously; init() may not return until queries work.
  async #waitForIndex(): Promise<void> {
    const deadline = Date.now() + INDEX_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const index = (await this.#indexes()).find((candidate) => candidate.name === INDEX_NAME);
      if (index?.queryable === true || index?.status === 'READY') return;
      if (index?.status === 'FAILED') {
        throw new Error(`MongoDB search index "${INDEX_NAME}" failed to build`);
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    throw new Error(`MongoDB search index "${INDEX_NAME}" was not ready within ${INDEX_TIMEOUT_MS}ms`);
  }

  async #waitForIndexedCount(vector: number[], expected: number): Promise<void> {
    const limit = Math.min(Math.max(expected, 1), 10_000);
    const deadline = Date.now() + INDEX_TIMEOUT_MS;

    while (Date.now() < deadline) {
      const rows = await this.#chunks
        .aggregate([
          {
            $vectorSearch: {
              index: INDEX_NAME,
              path: 'embedding',
              queryVector: vector,
              numCandidates: limit,
              limit,
            },
          },
          { $project: { _id: 1 } },
        ])
        .toArray();

      // A stale index lags in both directions: fewer rows after inserts, more after deletes.
      if (expected === 0 ? rows.length === 0 : rows.length >= limit) return;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error(`MongoDB search index "${INDEX_NAME}" did not catch up with the latest writes`);
  }

  async close(): Promise<void> {
    await this.#client.close();
  }

  async reset(): Promise<void> {
    await this.#chunks.deleteMany({});
    await this.#waitForIndexedCount(UNIT_VECTOR, 0);
  }

  async upsert(chunks: EmbeddedChunk[]): Promise<void> {
    if (chunks.length === 0) return;

    for (let offset = 0; offset < chunks.length; offset += UPSERT_BATCH) {
      const operations: AnyBulkWriteOperation<ChunkRow>[] = chunks
        .slice(offset, offset + UPSERT_BATCH)
        .map((chunk) => {
          const row = toRow(chunk);
          return { replaceOne: { filter: { _id: row._id }, replacement: row, upsert: true } };
        });
      await this.#chunks.bulkWrite(operations, { ordered: false });
    }

    await this.#waitForIndexedCount(chunks[0]!.vector, chunks.length);
  }

  async search(query: SearchQuery): Promise<SearchHit[]> {
    const filter = toMongoFilter(query.filters);

    const rows = await this.#chunks
      .aggregate<WithId<ChunkRow> & { score: number }>([
        {
          $vectorSearch: {
            index: INDEX_NAME,
            path: 'embedding',
            queryVector: query.vector,
            numCandidates: Math.max(query.topK * 10, 100),
            limit: query.topK,
            ...(filter ? { filter } : {}),
          },
        },
        { $set: { score: { $meta: 'vectorSearchScore' } } },
        { $project: { embedding: 0 } },
      ])
      .toArray();

    return rows.map((row, index) => ({
      rank: index + 1,
      score: row.score,
      chunk: toChunk(row),
    }));
  }

  async getDocument(id: string): Promise<Document | null> {
    const rows = await this.#chunks
      .find({ documentId: id })
      .sort({ position: 1, _id: 1 })
      .project<ChunkRow>({ embedding: 0 })
      .toArray();

    const first = rows[0];
    if (!first) return null;

    return {
      id: first.documentId,
      title: first.title,
      url: first.url,
      metadata: toMetadata(first.tags),
      chunks: rows.map(toChunk),
    };
  }

  async stats(): Promise<StoreStats> {
    const [chunks, documentIds, sample] = await Promise.all([
      this.#chunks.countDocuments({}),
      this.#chunks.distinct('documentId'),
      this.#chunks.findOne({}, { projection: { embedding: 1 } }),
    ]);

    return {
      store: 'mongo',
      documents: documentIds.length,
      chunks,
      dimensions: sample?.embedding.length ?? 0,
    };
  }
}

export function createMongoStore(url: string = process.env.MONGO_URL ?? DEFAULT_URL): MongoStore {
  return new MongoStore(url);
}
