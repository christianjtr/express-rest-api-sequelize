import { MongoClient } from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMongoStore } from '../../src/stores/mongo.ts';
import { describeStoreContract } from './store-contract.ts';

const url = process.env.MONGO_URL ?? 'mongodb://localhost:27017/rag?directConnection=true';

describeStoreContract('mongo', () => createMongoStore(url));

describe('mongo schema validator', () => {
  const client = new MongoClient(url);
  const chunks = client.db().collection<{ _id: string } & Record<string, unknown>>('chunks');

  beforeAll(async () => {
    const store = createMongoStore(url);
    await store.init();
    await store.close();
  });

  afterAll(async () => {
    await client.close();
  });

  it('rejects a chunk without its embedding', async () => {
    await expect(
      chunks.insertOne({
        _id: 'chunk:missing-embedding',
        documentId: 'missing-embedding',
        title: 'Missing embedding',
        url: 'https://example.com',
        section: 'Test',
        position: 1,
        text: 'This document should never be stored.',
        tags: {},
      }),
    ).rejects.toThrow(/validation/i);
  });
});
