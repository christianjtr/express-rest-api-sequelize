import type { Chunk, CorpusArticle } from './types.ts';

export interface ChunkOptions {
  maxChars?: number;
  overlapChars?: number;
}

// all-MiniLM-L6-v2 truncates at 256 tokens; 900 characters keeps every chunk in range.
const DEFAULT_MAX_CHARS = 900;
const DEFAULT_OVERLAP_CHARS = 180;
const MIN_MAX_CHARS = 100;

export function slugify(heading: string): string {
  const slug = heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'body';
}

function normalize(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function hardSplit(text: string, size: number): string[] {
  const parts: string[] = [];
  for (let index = 0; index < text.length; index += size) {
    parts.push(text.slice(index, index + size));
  }
  return parts;
}

function toUnits(paragraph: string, maxChars: number): string[] {
  if (paragraph.length <= maxChars) return [paragraph];

  const units: string[] = [];
  let current = '';
  for (const sentence of paragraph.split(/(?<=[.!?])\s+/)) {
    if (sentence.length > maxChars) {
      if (current) {
        units.push(current);
        current = '';
      }
      units.push(...hardSplit(sentence, maxChars));
      continue;
    }
    if (current && current.length + sentence.length + 1 > maxChars) {
      units.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) units.push(current);
  return units;
}

function tail(text: string, limit: number): string {
  if (limit <= 0 || text.length <= limit) return '';
  const slice = text.slice(text.length - limit);
  const firstSpace = slice.search(/\s/);
  return (firstSpace === -1 ? slice : slice.slice(firstSpace + 1)).trim();
}

export function splitText(text: string, options: ChunkOptions = {}): string[] {
  const maxChars = Math.max(MIN_MAX_CHARS, options.maxChars ?? DEFAULT_MAX_CHARS);
  const overlapChars = Math.min(
    options.overlapChars ?? DEFAULT_OVERLAP_CHARS,
    Math.floor(maxChars / 2),
  );
  const units = normalize(text)
    .split(/\n{2,}/)
    .flatMap((paragraph) => toUnits(paragraph, maxChars));

  const chunks: string[] = [];
  let current = '';
  for (const unit of units) {
    if (!current) {
      current = unit;
      continue;
    }
    if (current.length + unit.length + 2 <= maxChars) {
      current = `${current}\n\n${unit}`;
      continue;
    }
    chunks.push(current);
    const overlap = tail(current, overlapChars);
    const prefix = overlap && overlap.length + unit.length + 2 <= maxChars ? `${overlap}\n\n` : '';
    current = `${prefix}${unit}`;
  }
  if (current) chunks.push(current);
  return chunks;
}

export function chunkArticle(article: CorpusArticle, options: ChunkOptions = {}): Chunk[] {
  const chunks: Chunk[] = [];
  for (const section of article.sections) {
    const slug = slugify(section.heading);
    splitText(section.text, options).forEach((text, index) => {
      chunks.push({
        id: `${article.id}:${slug}:${index + 1}`,
        documentId: article.id,
        title: article.title,
        url: article.url,
        section: section.heading,
        position: index + 1,
        text,
        metadata: { ...article.metadata },
      });
    });
  }
  return chunks;
}
