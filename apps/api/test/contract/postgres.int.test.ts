import { createPostgresStore } from '../../src/stores/postgres.ts';
import { describeStoreContract } from './store-contract.ts';

const connectionString = process.env.DATABASE_URL ?? 'postgres://rag:rag@localhost:5432/rag';

describeStoreContract('postgres', () => createPostgresStore(connectionString));
