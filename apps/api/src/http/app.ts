import express from 'express';
import type { Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import { stringify } from 'yaml';
import { extractiveAnswer } from '../core/answer.ts';
import { splitText } from '../core/chunker.ts';
import type { Embedder } from '../core/embedder.ts';
import type { SearchFilters, SearchQuery, Store } from '../core/types.ts';
import { openApiDocument } from '../openapi.ts';
import { HttpError } from './errors.ts';
import { errorHandler } from './error-handler.ts';
import { chunkRequestSchema, documentParamsSchema, retrievalRequestSchema } from './schemas.ts';

export interface AppDependencies {
  store: Store;
  embedder: Embedder;
  storeName: string;
}

function toSearchQuery(
  vector: number[],
  input: { topK: number; filters?: SearchFilters | undefined },
): SearchQuery {
  return input.filters
    ? { vector, topK: input.topK, filters: input.filters }
    : { vector, topK: input.topK };
}

export function createApp({ store, embedder, storeName }: AppDependencies): Express {
  const app = express();
  app.disable('x-powered-by');
  // The showcase is served from another origin (5173 in dev, 8080 in compose).
  app.use((request, response, next) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (request.method === 'OPTIONS') {
      response.sendStatus(204);
      return;
    }
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_request, response) => {
    response.json({ status: 'ok', store: storeName, embedder: embedder.name });
  });

  app.get('/api/v1/meta', async (_request, response) => {
    const stats = await store.stats();
    response.json({
      store: storeName,
      embedder: embedder.name,
      dimensions: embedder.dimensions,
      documents: stats.documents,
      chunks: stats.chunks,
    });
  });

  app.post('/api/v1/search', async (request, response) => {
    const input = retrievalRequestSchema.parse(request.body);
    const started = performance.now();
    const hits = await store.search(
      toSearchQuery(await embedder.embed(input.query), input),
    );
    response.json({
      query: input.query,
      store: storeName,
      tookMs: Math.round(performance.now() - started),
      hits,
    });
  });

  app.post('/api/v1/answer', async (request, response) => {
    const input = retrievalRequestSchema.parse(request.body);
    const hits = await store.search(
      toSearchQuery(await embedder.embed(input.query), input),
    );
    const { answer, citations } = extractiveAnswer(input.query, hits);
    response.json({ query: input.query, store: storeName, answer, citations });
  });

  app.get('/api/v1/documents/:id', async (request, response) => {
    const { id } = documentParamsSchema.parse(request.params);
    const document = await store.getDocument(id);
    if (!document) throw new HttpError(404, 'NOT_FOUND', `Document "${id}" not found`);
    response.json(document);
  });

  app.post('/api/v1/chunk', (request, response) => {
    const input = chunkRequestSchema.parse(request.body);
    const chunks = splitText(input.text, {
      maxChars: input.maxChars,
      overlapChars: input.overlapChars,
    });
    response.json({
      chunks: chunks.map((text, index) => ({ index: index + 1, text, chars: text.length })),
    });
  });

  app.get('/openapi.json', (_request, response) => {
    response.json(openApiDocument);
  });

  app.get('/openapi.yaml', (_request, response) => {
    response.type('text/yaml').send(stringify(openApiDocument));
  });

  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));

  app.use((_request, _response, next) => {
    next(new HttpError(404, 'NOT_FOUND', 'Route not found'));
  });

  app.use(errorHandler);
  return app;
}
