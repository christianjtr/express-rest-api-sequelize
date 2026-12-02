import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config.ts';

describe('loadConfig', () => {
  it('defaults to the in-memory store on port 3001 with the onnx embedder', () => {
    expect(loadConfig({})).toEqual({
      port: 3001,
      store: 'memory',
      embedder: { kind: 'onnx' },
    });
  });

  it('reads the store, port, embedder, and model settings from the environment', () => {
    expect(
      loadConfig({
        STORE: 'qdrant',
        PORT: '3003',
        EMBEDDER: 'fixture',
        MODEL_ID: 'Xenova/all-MiniLM-L6-v2',
        MODEL_CACHE_DIR: '.cache/models',
      }),
    ).toEqual({
      port: 3003,
      store: 'qdrant',
      embedder: {
        kind: 'fixture',
        modelId: 'Xenova/all-MiniLM-L6-v2',
        cacheDir: '.cache/models',
      },
    });
  });

  it('rejects an unknown store', () => {
    expect(() => loadConfig({ STORE: 'redis' })).toThrow(/Unknown STORE "redis"/);
  });

  it('rejects an invalid port', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/Invalid PORT/);
    expect(() => loadConfig({ PORT: '0' })).toThrow(/Invalid PORT/);
  });

  it('rejects an unknown embedder', () => {
    expect(() => loadConfig({ EMBEDDER: 'openai' })).toThrow(/Unknown EMBEDDER "openai"/);
  });
});
