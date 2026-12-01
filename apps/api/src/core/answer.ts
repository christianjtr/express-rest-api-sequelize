import { splitSentences, tokenize } from './text.ts';
import type { SearchHit } from './types.ts';

export interface Citation {
  documentId: string;
  title: string;
  url: string;
  section: string;
  rank: number;
}

export interface AnswerOptions {
  maxChunks?: number;
  maxSentences?: number;
}

export interface ExtractiveAnswer {
  answer: string;
  citations: Citation[];
}

interface Candidate {
  sentence: string;
  hit: SearchHit;
  order: number;
  overlap: number;
}

export function extractiveAnswer(
  query: string,
  hits: SearchHit[],
  options: AnswerOptions = {},
): ExtractiveAnswer {
  const maxChunks = options.maxChunks ?? 3;
  const maxSentences = options.maxSentences ?? 4;
  const queryTokens = new Set(tokenize(query));

  const candidates: Candidate[] = [];
  for (const hit of hits.slice(0, maxChunks)) {
    splitSentences(hit.chunk.text).forEach((sentence, index) => {
      const overlap = tokenize(sentence).filter((token) => queryTokens.has(token)).length;
      candidates.push({ sentence, hit, order: hit.rank * 1_000 + index, overlap });
    });
  }

  const chosen = [...candidates]
    .sort((a, b) => b.overlap - a.overlap || a.order - b.order)
    .slice(0, maxSentences)
    .sort((a, b) => a.order - b.order);

  const citations: Citation[] = [];
  const seen = new Set<string>();
  for (const candidate of chosen) {
    const { chunk } = candidate.hit;
    if (seen.has(chunk.id)) continue;
    seen.add(chunk.id);
    citations.push({
      documentId: chunk.documentId,
      title: chunk.title,
      url: chunk.url,
      section: chunk.section,
      rank: candidate.hit.rank,
    });
  }

  return { answer: chosen.map((candidate) => candidate.sentence).join(' '), citations };
}
