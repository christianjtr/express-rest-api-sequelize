import type { EmbedderConfig } from './core/embedder.ts';

export type StoreKind = 'memory' | 'postgres' | 'mongo' | 'qdrant';

export interface ApiConfig {
  port: number;
  store: StoreKind;
  embedder: EmbedderConfig;
}

const STORE_KINDS: StoreKind[] = ['memory', 'postgres', 'mongo', 'qdrant'];

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const store = (env.STORE ?? 'memory') as StoreKind;
  if (!STORE_KINDS.includes(store)) {
    throw new Error(`Unknown STORE "${store}". Use one of: ${STORE_KINDS.join(', ')}`);
  }

  const port = Number(env.PORT ?? 3001);
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`Invalid PORT "${env.PORT}"`);
  }

  const kind = env.EMBEDDER ?? 'onnx';
  if (kind !== 'onnx' && kind !== 'fixture') {
    throw new Error(`Unknown EMBEDDER "${kind}". Use onnx or fixture.`);
  }

  const embedder: EmbedderConfig = { kind };
  if (env.MODEL_ID) embedder.modelId = env.MODEL_ID;
  if (env.MODEL_CACHE_DIR) embedder.cacheDir = env.MODEL_CACHE_DIR;

  return { port, store, embedder };
}
