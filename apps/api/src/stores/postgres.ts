import { Pool } from 'pg';
import type { PoolClient } from 'pg';
import type {
  ArticleMetadata,
  Chunk,
  Document,
  EmbeddedChunk,
  SearchHit,
  SearchQuery,
  Store,
  StoreStats,
} from '../core/types.ts';

const DEFAULT_DATABASE_URL = 'postgres://rag:rag@localhost:5432/rag';

// One table, metadata denormalized onto every chunk, 384 dimensions to match the embedder.
const SCHEMA = `
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS chunks (
  id text PRIMARY KEY,
  document_id text NOT NULL,
  title text NOT NULL,
  url text NOT NULL,
  section text NOT NULL,
  position integer NOT NULL,
  text text NOT NULL,
  genre text,
  platform text,
  year integer,
  developer text,
  embedding vector(384) NOT NULL
);

CREATE INDEX IF NOT EXISTS chunks_embedding_hnsw
  ON chunks USING hnsw (embedding vector_cosine_ops);
`;

const INSERT_COLUMNS = [
  'id',
  'document_id',
  'title',
  'url',
  'section',
  'position',
  'text',
  'genre',
  'platform',
  'year',
  'developer',
  'embedding',
];

const UPSERT_BATCH = 200;

interface ChunkRow {
  id: string;
  document_id: string;
  title: string;
  url: string;
  section: string;
  position: number;
  text: string;
  genre: string | null;
  platform: string | null;
  year: number | null;
  developer: string | null;
}

interface ScoredChunkRow extends ChunkRow {
  score: number;
}

function toVector(vector: number[]): string {
  return `[${vector.join(',')}]`;
}

function toMetadata(row: ChunkRow): ArticleMetadata {
  const metadata: ArticleMetadata = {};
  if (row.genre !== null) metadata.genre = row.genre;
  if (row.platform !== null) metadata.platform = row.platform;
  if (row.year !== null) metadata.year = row.year;
  if (row.developer !== null) metadata.developer = row.developer;
  return metadata;
}

function toChunk(row: ChunkRow): Chunk {
  return {
    id: row.id,
    documentId: row.document_id,
    title: row.title,
    url: row.url,
    section: row.section,
    position: row.position,
    text: row.text,
    metadata: toMetadata(row),
  };
}

export class PostgresStore implements Store {
  readonly #pool: Pool;

  constructor(connectionString: string = DEFAULT_DATABASE_URL) {
    this.#pool = new Pool({ connectionString, max: 4 });
  }

  async init(): Promise<void> {
    await this.#pool.query(SCHEMA);
  }

  async close(): Promise<void> {
    await this.#pool.end();
  }

  async reset(): Promise<void> {
    await this.#pool.query('TRUNCATE TABLE chunks');
  }

  async upsert(chunks: EmbeddedChunk[]): Promise<void> {
    if (chunks.length === 0) return;

    const client = await this.#pool.connect();
    try {
      await client.query('BEGIN');
      for (let offset = 0; offset < chunks.length; offset += UPSERT_BATCH) {
        await this.#upsertBatch(client, chunks.slice(offset, offset + UPSERT_BATCH));
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async #upsertBatch(client: PoolClient, batch: EmbeddedChunk[]): Promise<void> {
    const values: (string | number | null)[] = [];
    const tuples = batch.map((chunk, row) => {
      const base = row * INSERT_COLUMNS.length;
      values.push(
        chunk.id,
        chunk.documentId,
        chunk.title,
        chunk.url,
        chunk.section,
        chunk.position,
        chunk.text,
        chunk.metadata.genre ?? null,
        chunk.metadata.platform ?? null,
        chunk.metadata.year ?? null,
        chunk.metadata.developer ?? null,
        toVector(chunk.vector),
      );
      const placeholders = INSERT_COLUMNS.map((_, column) => `$${base + column + 1}`);
      return `(${placeholders.join(', ')})`;
    });

    const updates = INSERT_COLUMNS.filter((column) => column !== 'id')
      .map((column) => `${column} = EXCLUDED.${column}`)
      .join(', ');

    await client.query(
      `INSERT INTO chunks (${INSERT_COLUMNS.join(', ')})
       VALUES ${tuples.join(', ')}
       ON CONFLICT (id) DO UPDATE SET ${updates}`,
      values,
    );
  }

  async search(query: SearchQuery): Promise<SearchHit[]> {
    const values: (string | number)[] = [toVector(query.vector)];
    const conditions: string[] = [];

    const filters = query.filters;
    if (filters?.genre !== undefined) {
      values.push(filters.genre);
      conditions.push(`genre = $${values.length}`);
    }
    if (filters?.platform !== undefined) {
      values.push(filters.platform);
      conditions.push(`platform = $${values.length}`);
    }
    if (filters?.year !== undefined) {
      values.push(filters.year);
      conditions.push(`year = $${values.length}`);
    }
    if (filters?.developer !== undefined) {
      values.push(filters.developer);
      conditions.push(`developer = $${values.length}`);
    }

    values.push(query.topK);
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows } = await this.#pool.query<ScoredChunkRow>(
      `SELECT id, document_id, title, url, section, position, text,
              genre, platform, year, developer,
              1 - (embedding <=> $1::vector) AS score
       FROM chunks
       ${where}
       ORDER BY embedding <=> $1::vector
       LIMIT $${values.length}`,
      values,
    );

    return rows.map((row, index) => ({
      rank: index + 1,
      score: Number(row.score),
      chunk: toChunk(row),
    }));
  }

  async getDocument(id: string): Promise<Document | null> {
    const { rows } = await this.#pool.query<ChunkRow>(
      `SELECT id, document_id, title, url, section, position, text,
              genre, platform, year, developer
       FROM chunks
       WHERE document_id = $1
       ORDER BY position, id`,
      [id],
    );

    const first = rows[0];
    if (!first) return null;

    return {
      id: first.document_id,
      title: first.title,
      url: first.url,
      metadata: toMetadata(first),
      chunks: rows.map(toChunk),
    };
  }

  async stats(): Promise<StoreStats> {
    const { rows } = await this.#pool.query<{
      documents: number;
      chunks: number;
      dimensions: number;
    }>(
      `SELECT count(DISTINCT document_id)::int AS documents,
              count(*)::int AS chunks,
              coalesce(max(vector_dims(embedding)), 0)::int AS dimensions
       FROM chunks`,
    );

    const row = rows[0];
    return {
      store: 'postgres',
      documents: row?.documents ?? 0,
      chunks: row?.chunks ?? 0,
      dimensions: row?.dimensions ?? 0,
    };
  }
}

export function createPostgresStore(
  connectionString: string = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
): PostgresStore {
  return new PostgresStore(connectionString);
}
