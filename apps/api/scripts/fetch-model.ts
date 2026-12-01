import { env, pipeline } from '@huggingface/transformers';

env.cacheDir = process.env.MODEL_CACHE_DIR ?? '.cache/models';

const modelId = process.env.MODEL_ID ?? 'Xenova/all-MiniLM-L6-v2';

await pipeline('feature-extraction', modelId);

console.log(`model ready: ${modelId}`);
