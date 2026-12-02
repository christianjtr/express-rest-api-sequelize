import type { Store } from '../core/types.ts';
import type { StoreKind } from '../config.ts';
import { createMemoryStore } from './memory.ts';
import { createPostgresStore } from './postgres.ts';
import { createQdrantStore } from './qdrant.ts';

export function createStore(kind: StoreKind): Store {
  switch (kind) {
    case 'memory':
      return createMemoryStore();
    case 'postgres':
      return createPostgresStore();
    case 'qdrant':
      return createQdrantStore();
    case 'mongo':
      throw new Error(`STORE=${kind} adapter is not implemented yet; use STORE=memory, postgres or qdrant`);
  }
}
