import { FixtureEmbedder } from './fixture-embedder.ts';

export interface Embedder {
  readonly name: string;
  readonly dimensions: number;
  embed(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
}

export interface EmbedderConfig {
  kind: 'onnx' | 'fixture';
  modelId?: string | undefined;
  cacheDir?: string | undefined;
}

export async function createEmbedder(config: EmbedderConfig): Promise<Embedder> {
  if (config.kind === 'fixture') return new FixtureEmbedder();
  const { createOnnxEmbedder } = await import('./onnx-embedder.ts');
  return createOnnxEmbedder({ modelId: config.modelId, cacheDir: config.cacheDir });
}
