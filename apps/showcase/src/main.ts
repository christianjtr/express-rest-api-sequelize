import { animate, inView } from 'motion';
import {
  RECORDED,
  SAMPLE_QUERY,
  STORES,
  searchStore,
  type ResultRow,
  type StoreInfo,
} from './api.ts';

type Status = 'sample' | 'connecting' | 'live' | 'offline';

const STATUS_LABEL: Record<Status, string> = {
  sample: 'Sample',
  connecting: 'Connecting',
  live: 'Live',
  offline: 'Offline',
};

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function must<T extends Element>(selector: string, parent: ParentNode = document): T {
  const element = parent.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function storeCard(key: StoreInfo['key']): HTMLElement {
  return must<HTMLElement>(`.store-card[data-store="${key}"]`);
}

function setStatus(card: HTMLElement, status: Status): void {
  const badge = must<HTMLElement>('[data-badge]', card);
  badge.dataset.state = status;
  badge.textContent = STATUS_LABEL[status];
}

function renderHits(card: HTMLElement, rows: ResultRow[], animateRows: boolean): void {
  const list = must<HTMLOListElement>('[data-hits]', card);
  list.replaceChildren();

  if (rows.length === 0) {
    list.append(element('li', 'hits-empty', 'No chunks matched.'));
    return;
  }

  const topScore = rows.reduce((top, row) => Math.max(top, row.score), 0) || 1;

  rows.forEach((row, index) => {
    const item = element('li', 'hit');
    const rank = element('span', 'hit-rank', `#${row.rank}`);
    const body = element('div', 'hit-body');

    const title = element('a', 'hit-title', row.title);
    title.href = row.url;
    title.target = '_blank';
    title.rel = 'noreferrer';

    const meta = element('span', 'hit-meta', `${row.section} · ${row.documentId}`);

    const scoreRow = element('span', 'hit-score');
    const bar = element('span', 'hit-bar');
    const fill = element('span', 'hit-fill');
    fill.style.width = `${Math.max(6, (row.score / topScore) * 100)}%`;
    const value = element('span', 'hit-value', row.score.toFixed(3));
    bar.append(fill);
    scoreRow.append(bar, value);

    body.append(title, meta, scoreRow);
    item.append(rank, body);
    list.append(item);

    if (animateRows && !reduceMotion) {
      item.style.opacity = '0';
      animate(
        item,
        { opacity: 1, x: [8, 0] },
        { delay: index * 0.05, duration: 0.3, ease: 'easeOut' },
      );
    }
  });
}

function reveal(root: ParentNode): void {
  if (reduceMotion) return;

  const elements = [...root.querySelectorAll<HTMLElement>('[data-reveal]')];
  for (const target of elements) {
    target.style.opacity = '0';
    target.style.transform = 'translateY(16px)';
  }
  elements.forEach((target, index) => {
    animate(
      target,
      { opacity: 1, y: 0 },
      { delay: index * 0.06, duration: 0.5, ease: 'easeOut' },
    );
  });
}

function animateChunking(scene: HTMLElement): void {
  if (reduceMotion) return;

  const source = must<HTMLElement>('.chunk-source', scene);
  const blade = must<HTMLElement>('[data-blade]', scene);
  animate(
    blade,
    { opacity: [0, 1, 1, 0], y: [0, source.clientHeight] },
    { duration: 1.2, ease: 'easeInOut' },
  );

  scene.querySelectorAll<HTMLElement>('[data-chunk]').forEach((card, index) => {
    card.style.opacity = '0';
    animate(
      card,
      { opacity: 1, x: [18, 0] },
      { delay: 0.3 + index * 0.16, duration: 0.4, ease: 'easeOut' },
    );
  });
}

const cards = new Map<StoreInfo['key'], HTMLElement>();
for (const store of STORES) {
  const card = storeCard(store.key);
  cards.set(store.key, card);
  renderHits(card, RECORDED[store.key], false);
  setStatus(card, 'sample');
}

const form = must<HTMLFormElement>('[data-query-form]');
const input = must<HTMLInputElement>('#query');
const statusLine = must<HTMLElement>('[data-retrieval-status]');
const submit = must<HTMLButtonElement>('button[type="submit"]', form);
let running = false;

async function runQuery(): Promise<void> {
  if (running) return;

  const query = input.value.trim();
  if (!query) {
    input.focus();
    return;
  }

  input.value = query;
  running = true;
  submit.disabled = true;
  submit.textContent = '...';
  statusLine.textContent = 'CONNECTING · asking all three APIs…';
  for (const store of STORES) setStatus(cards.get(store.key) ?? storeCard(store.key), 'connecting');

  const results = await Promise.allSettled(STORES.map((store) => searchStore(store, query)));

  let live = 0;
  results.forEach((result, index) => {
    const store = STORES[index];
    if (!store) return;
    const card = cards.get(store.key) ?? storeCard(store.key);
    if (result.status === 'fulfilled') {
      live += 1;
      setStatus(card, 'live');
      renderHits(card, result.value, true);
    } else {
      setStatus(card, 'offline');
      renderHits(card, RECORDED[store.key], true);
    }
  });

  statusLine.textContent =
    live === STORES.length
      ? `3/3 LIVE · "${query}"`
      : `${live}/3 LIVE · unreachable APIs show the recorded sample for "${SAMPLE_QUERY}"`;

  submit.disabled = false;
  submit.textContent = 'Run';
  running = false;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void runQuery();
});

reveal(must<HTMLElement>('.hero'));

const seen = new Set<Element>();
for (const scene of document.querySelectorAll<HTMLElement>('.scene')) {
  inView(
    scene,
    () => {
      if (seen.has(scene)) return;
      seen.add(scene);
      reveal(scene);
      if (scene.id === 'chunking') animateChunking(scene);
    },
    { amount: 0.2 },
  );
}
