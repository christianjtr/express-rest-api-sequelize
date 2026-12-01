import type { Embedder } from './embedder.ts';

export interface OnnxEmbedderOptions {
  modelId?: string | undefined;
  cacheDir?: string | undefined;
}

const DIMENSIONS = 384;
const DEFAULT_MODEL = 'Xenova/all-MiniLM-L6-v2';

interface TensorLike {
  tolist(): number[][];
}

type FeatureExtractor = (
  texts: string[],
  options: { pooling: 'mean'; normalize: true },
) => Promise<TensorLike>;

export async function createOnnxEmbedder(options: OnnxEmbedderOptions = {}): Promise<Embedder> {
  const { env, pipeline } = await import('@huggingface/transformers');
  env.cacheDir = options.cacheDir ?? '.cache/models';

  const extractor = (await pipeline(
    'feature-extraction',
    options.modelId ?? DEFAULT_MODEL,
  )) as unknown as FeatureExtractor;

  const embedBatch = async (texts: string[]): Promise<number[][]> => {
    if (texts.length === 0) return [];
    const output = await extractor(texts, { pooling: 'mean', normalize: true });
    return output.tolist().map((vector) => {
      if (vector.length !== DIMENSIONS) {
        throw new Error(`Expected ${DIMENSIONS} dimensions, got ${vector.length}`);
      }
      return vector;
    });
  };

  return {
    name: 'onnx',
    dimensions: DIMENSIONS,
    embed: async (text) => (await embedBatch([text]))[0] ?? [],
    embedBatch,
  };
}
