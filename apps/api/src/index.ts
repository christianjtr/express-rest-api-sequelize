import { loadConfig } from './config.ts';
import { loadCorpus } from './corpus.ts';
import { createEmbedder } from './core/embedder.ts';
import { createApp } from './http/app.ts';
import { seedStore } from './seed.ts';
import { createStore } from './stores/index.ts';

const config = loadConfig();
const embedder = await createEmbedder(config.embedder);
const store = createStore(config.store);
await store.init();

if (config.store === 'memory') {
  const chunks = await seedStore(store, embedder, await loadCorpus());
  console.log(`seeded memory store with ${chunks} chunks`);
}

const app = createApp({ store, embedder, storeName: config.store });

app.listen(config.port, () => {
  console.log(
    `api listening on http://localhost:${config.port} (store=${config.store}, embedder=${embedder.name})`,
  );
});
