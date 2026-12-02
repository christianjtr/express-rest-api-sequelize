import type { Store } from '../core/types.ts';
import type { StoreKind } from '../config.ts';
import { createMemoryStore } from './memory.ts';
import { createPostgresStore } from './postgres.ts';

export function createStore(kind: StoreKind): Store {
  switch (kind) {
    case 'memory':
      return createMemoryStore();
    case 'postgres':
      return createPostgresStore();
    case 'mongo':
    case 'qdrant':
      throw new Error(`STORE=${kind} adapter is not implemented yet; use STORE=memory or STORE=postgres`);
  }
}
