import { createMongoStore } from '../../src/stores/mongo.ts';
import { describeStoreContract } from './store-contract.ts';

const url = process.env.MONGO_URL ?? 'mongodb://localhost:27017/rag?directConnection=true';

describeStoreContract('mongo', () => createMongoStore(url));
