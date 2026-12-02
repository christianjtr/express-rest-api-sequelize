export interface ArticleMetadata {
  genre?: string;
  platform?: string;
  year?: number;
  developer?: string;
  publisher?: string;
  series?: string;
}

export interface ArticleSection {
  heading: string;
  text: string;
}

export interface CorpusArticle {
  id: string;
  title: string;
  url: string;
  metadata: ArticleMetadata;
  sections: ArticleSection[];
  retrievedAt?: string;
}

export interface Chunk {
  id: string;
  documentId: string;
  title: string;
  url: string;
  section: string;
  position: number;
  text: string;
  metadata: ArticleMetadata;
}

export interface EmbeddedChunk extends Chunk {
  vector: number[];
}

export interface SearchFilters {
  genre?: string | undefined;
  platform?: string | undefined;
  year?: number | undefined;
  developer?: string | undefined;
}

export interface SearchQuery {
  vector: number[];
  topK: number;
  filters?: SearchFilters;
}

export interface SearchHit {
  rank: number;
  score: number;
  chunk: Chunk;
}

export interface Document {
  id: string;
  title: string;
  url: string;
  metadata: ArticleMetadata;
  chunks: Chunk[];
}

export interface StoreStats {
  store: string;
  documents: number;
  chunks: number;
  dimensions: number;
}

export interface Store {
  init(): Promise<void>;
  reset(): Promise<void>;
  upsert(chunks: EmbeddedChunk[]): Promise<void>;
  search(query: SearchQuery): Promise<SearchHit[]>;
  getDocument(id: string): Promise<Document | null>;
  stats(): Promise<StoreStats>;
  close?(): Promise<void>;
}
