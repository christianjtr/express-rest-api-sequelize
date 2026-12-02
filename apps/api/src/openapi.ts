import { createDocument } from 'zod-openapi';
import {
  answerResponseSchema,
  chunkRequestSchema,
  chunkResponseSchema,
  documentParamsSchema,
  documentResponseSchema,
  errorResponseSchema,
  healthResponseSchema,
  metaResponseSchema,
  retrievalRequestSchema,
  searchResponseSchema,
} from './http/schemas.ts';

const errorResponse = (description: string) => ({
  description,
  content: { 'application/json': { schema: errorResponseSchema } },
});

export const openApiDocument = createDocument({
  openapi: '3.1.0',
  info: {
    title: 'rag-three-ways API',
    version: '0.1.0',
    description: [
      'One retrieval-augmented generation API with three interchangeable vector stores:',
      'PostgreSQL + pgvector, MongoDB Atlas Local, and Qdrant.',
      '',
      '`STORE` selects the backend; it never changes this contract.',
      '`rank` is the only cross-store ordering signal. `score` is raw and store-native,',
      'so it is not comparable across stores.',
    ].join('\n'),
  },
  servers: [
    { url: 'http://localhost:3001', description: 'PostgreSQL + pgvector' },
    { url: 'http://localhost:3002', description: 'MongoDB Atlas Local' },
    { url: 'http://localhost:3003', description: 'Qdrant' },
  ],
  tags: [
    { name: 'health', description: 'Liveness and configuration' },
    { name: 'retrieval', description: 'Search and extractive answers' },
    { name: 'documents', description: 'Stored articles' },
    { name: 'tooling', description: 'Inspect pipeline behavior' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['health'],
        summary: 'Liveness plus the active store and embedder',
        responses: {
          '200': {
            description: 'Service is up',
            content: { 'application/json': { schema: healthResponseSchema } },
          },
        },
      },
    },
    '/api/v1/meta': {
      get: {
        tags: ['health'],
        summary: 'Corpus and store statistics',
        responses: {
          '200': {
            description: 'Current store contents',
            content: { 'application/json': { schema: metaResponseSchema } },
          },
        },
      },
    },
    '/api/v1/search': {
      post: {
        tags: ['retrieval'],
        summary: 'Retrieve ranked chunks',
        description:
          'Embeds the query with the shared embedder and delegates to the active store. ' +
          'Filters combine with AND.',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: retrievalRequestSchema } },
        },
        responses: {
          '200': {
            description: 'Ranked chunks',
            content: { 'application/json': { schema: searchResponseSchema } },
          },
          '400': errorResponse('Invalid request body'),
          '500': errorResponse('Unexpected server error'),
        },
      },
    },
    '/api/v1/answer': {
      post: {
        tags: ['retrieval'],
        summary: 'Extractive answer with citations',
        description:
          'Retrieves chunks, selects the sentences with the most query overlap, and returns ' +
          'the sources in reading order. No generative model is involved in v1.',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: retrievalRequestSchema } },
        },
        responses: {
          '200': {
            description: 'Answer built from the corpus',
            content: { 'application/json': { schema: answerResponseSchema } },
          },
          '400': errorResponse('Invalid request body'),
          '500': errorResponse('Unexpected server error'),
        },
      },
    },
    '/api/v1/documents/{id}': {
      get: {
        tags: ['documents'],
        summary: 'One article with its chunks',
        requestParams: { path: documentParamsSchema },
        responses: {
          '200': {
            description: 'The stored article',
            content: { 'application/json': { schema: documentResponseSchema } },
          },
          '400': errorResponse('Invalid document id'),
          '404': errorResponse('Document not found'),
        },
      },
    },
    '/api/v1/chunk': {
      post: {
        tags: ['tooling'],
        summary: 'Preview how text is chunked',
        description: 'Runs the same chunker used by the seed, without touching any store.',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: chunkRequestSchema } },
        },
        responses: {
          '200': {
            description: 'Chunk previews',
            content: { 'application/json': { schema: chunkResponseSchema } },
          },
          '400': errorResponse('Invalid request body'),
        },
      },
    },
  },
});
