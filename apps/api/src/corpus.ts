import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { CorpusArticle } from './core/types.ts';

const DEFAULT_PATH = fileURLToPath(new URL('../../../corpus/games.jsonl', import.meta.url));

export async function loadCorpus(path = process.env.CORPUS_PATH ?? DEFAULT_PATH): Promise<CorpusArticle[]> {
  const text = await readFile(path, 'utf8');
  return text
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as CorpusArticle);
}
