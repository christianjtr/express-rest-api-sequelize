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

// Seed only an empty store. Re-running the embedder on every boot would waste time.
const existing = await store.stats();
if (existing.chunks === 0) {
  const chunks = await seedStore(store, embedder, await loadCorpus());
  console.log(`seeded ${config.store} store with ${chunks} chunks`);
} else {
  console.log(`${config.store} store already has ${existing.chunks} chunks`);
}

const app = createApp({ store, embedder, storeName: config.store });

app.listen(config.port, () => {
  console.log(
    `api listening on http://localhost:${config.port} (store=${config.store}, embedder=${embedder.name})`,
  );
});
