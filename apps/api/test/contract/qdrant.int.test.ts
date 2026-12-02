import { createQdrantStore } from '../../src/stores/qdrant.ts';
import { describeStoreContract } from './store-contract.ts';

const url = process.env.QDRANT_URL ?? 'http://localhost:6333';
const collection = process.env.QDRANT_COLLECTION ?? 'chunks';

describeStoreContract('qdrant', () => createQdrantStore(url, collection));
