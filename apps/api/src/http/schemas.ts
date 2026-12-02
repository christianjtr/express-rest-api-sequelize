import { z } from 'zod';

const exampleFilters = { genre: 'Puzzle', platform: 'PC', year: 2011, developer: 'Valve' };

export const articleMetadataSchema = z
  .object({
    genre: z.string().optional(),
    platform: z.string().optional(),
    year: z.number().int().min(1950).max(2100).optional(),
    developer: z.string().optional(),
    publisher: z.string().optional(),
    series: z.string().optional(),
  })
  .meta({ id: 'ArticleMetadata', description: 'Denormalized metadata copied to every chunk.' });

export const chunkSchema = z
  .object({
    id: z.string(),
    documentId: z.string(),
    title: z.string(),
    url: z.string(),
    section: z.string(),
    position: z.number().int().positive(),
    text: z.string(),
    metadata: articleMetadataSchema,
  })
  .meta({ id: 'Chunk', description: 'A section fragment with its article context.' });

export const searchFiltersSchema = z
  .object({
    genre: z.string().min(1).optional(),
    platform: z.string().min(1).optional(),
    year: z.number().int().min(1950).max(2100).optional(),
    developer: z.string().min(1).optional(),
  })
  .meta({ id: 'SearchFilters', description: 'Optional metadata filters, combined with AND.' });

export const retrievalRequestSchema = z
  .object({
    query: z.string().trim().min(1).max(500).meta({
      description: 'Natural-language question.',
      example: 'Which Valve games are first-person shooters?',
    }),
    topK: z.number().int().min(1).max(50).default(5).meta({
      description: 'Maximum number of chunks to return. Capped at 50.',
    }),
    filters: searchFiltersSchema.optional().meta({ example: exampleFilters }),
  })
  .meta({ id: 'RetrievalRequest', description: 'Shared body for search and answer.' });

export const searchHitSchema = z
  .object({
    rank: z.number().int().positive().meta({
      description: 'Store-independent position, starting at 1. The only cross-store ordering signal.',
    }),
    score: z.number().meta({
      description: 'Raw store-native similarity. Not comparable across stores.',
    }),
    chunk: chunkSchema,
  })
  .meta({ id: 'SearchHit' });

export const searchResponseSchema = z
  .object({
    query: z.string(),
    store: z.string(),
    tookMs: z.number().nonnegative(),
    hits: z.array(searchHitSchema),
  })
  .meta({ id: 'SearchResponse' });

export const citationSchema = z
  .object({
    documentId: z.string(),
    title: z.string(),
    url: z.string(),
    section: z.string(),
    rank: z.number().int().positive(),
  })
  .meta({ id: 'Citation' });

export const answerResponseSchema = z
  .object({
    query: z.string(),
    store: z.string(),
    answer: z.string(),
    citations: z.array(citationSchema),
  })
  .meta({ id: 'AnswerResponse' });

export const chunkRequestSchema = z
  .object({
    text: z.string().min(1).max(20_000),
    maxChars: z.number().int().min(100).max(2_000).default(900),
    overlapChars: z.number().int().min(0).max(1_000).default(180),
  })
  .meta({ id: 'ChunkRequest' });

export const chunkPreviewSchema = z
  .object({ index: z.number().int().positive(), text: z.string(), chars: z.number().int() })
  .meta({ id: 'ChunkPreview' });

export const chunkResponseSchema = z
  .object({ chunks: z.array(chunkPreviewSchema) })
  .meta({ id: 'ChunkResponse' });

export const documentResponseSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    url: z.string(),
    metadata: articleMetadataSchema,
    chunks: z.array(chunkSchema),
  })
  .meta({ id: 'Document' });

export const metaResponseSchema = z
  .object({
    store: z.string(),
    embedder: z.string(),
    dimensions: z.number().int().positive(),
    documents: z.number().int().nonnegative(),
    chunks: z.number().int().nonnegative(),
  })
  .meta({ id: 'MetaResponse' });

export const healthResponseSchema = z
  .object({
    status: z.literal('ok'),
    store: z.string(),
    embedder: z.string(),
  })
  .meta({ id: 'HealthResponse' });

export const errorResponseSchema = z
  .object({
    error: z.object({
      code: z.string(),
      message: z.string(),
      details: z
        .array(z.object({ path: z.string(), message: z.string() }))
        .optional(),
    }),
  })
  .meta({ id: 'ErrorResponse' });

export const documentParamsSchema = z.object({ id: z.string().min(1) });
