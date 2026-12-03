import type { Store } from '../core/types.ts';
import type { StoreKind } from '../config.ts';
import { createMemoryStore } from './memory.ts';
import { createMongoStore } from './mongo.ts';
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
      return createMongoStore();
  }
}
