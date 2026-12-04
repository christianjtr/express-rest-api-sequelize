import { animate, inView } from 'motion';
import {
  RECORDED,
  SAMPLE_QUERY,
  STORES,
  searchStore,
  type ResultRow,
  type StoreKey,
} from './api.ts';
import { compareStores } from './compare.ts';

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

function liveCard(key: StoreKey): HTMLElement {
  return must<HTMLElement>(`#live .store-card[data-store="${key}"]`);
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

  const visible = rows.slice(0, 3);
  const topScore = visible.reduce((top, row) => Math.max(top, row.score), 0) || 1;

  visible.forEach((row, index) => {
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

  const targets = [...root.querySelectorAll<HTMLElement>('[data-reveal]')];
  for (const target of targets) {
    target.style.opacity = '0';
    target.style.transform = 'translateY(16px)';
  }
  targets.forEach((target, index) => {
    animate(
      target,
      { opacity: 1, y: 0 },
      { delay: index * 0.05, duration: 0.45, ease: 'easeOut' },
    );
  });
}

function initTour(root: HTMLElement): void {
  const copies = [...root.querySelectorAll<HTMLElement>('[data-copy-step]')];
  if (copies.length === 0) return;

  const prev = must<HTMLButtonElement>('[data-tour-prev]', root);
  const next = must<HTMLButtonElement>('[data-tour-next]', root);
  const count = must<HTMLElement>('[data-tour-count]', root);
  const total = must<HTMLElement>('[data-tour-total]', root);
  const dotsHost = must<HTMLElement>('[data-tour-dots]', root);
  const announce = must<HTMLElement>('[data-tour-announce]', root);
  const totalSteps = copies.length;
  let current = 1;

  total.textContent = String(totalSteps);

  const dots = copies.map((copy, index) => {
    const dot = element('button', 'tour-dot', String(index + 1));
    dot.type = 'button';
    dot.setAttribute(
      'aria-label',
      `Step ${index + 1}: ${must<HTMLElement>('h3', copy).textContent ?? ''}`,
    );
    dot.addEventListener('click', () => setStep(index + 1));
    dotsHost.append(dot);
    return dot;
  });

  function setStep(step: number): void {
    current = Math.min(totalSteps, Math.max(1, step));
    root.dataset.active = String(current);

    copies.forEach((copy, index) => {
      copy.classList.toggle('is-active', index + 1 === current);
    });

    for (const scene of root.querySelectorAll<HTMLElement>('[data-scene-step]')) {
      scene.classList.toggle(
        'is-lit',
        Number(scene.dataset.sceneStep) === current,
      );
    }

    dots.forEach((dot, index) => {
      const on = index + 1 === current;
      dot.classList.toggle('is-active', on);
      if (on) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });

    count.textContent = String(current);
    prev.disabled = current === 1;
    next.disabled = current === totalSteps;

    const active = copies[current - 1];
    if (!active) return;
    announce.textContent = `Step ${current} of ${totalSteps}: ${must<HTMLElement>('h3', active).textContent ?? ''}`;

    if (!reduceMotion) {
      animate(
        active,
        { opacity: [0, 1], y: [8, 0] },
        { duration: 0.22, ease: 'easeOut' },
      );
    }
  }

  prev.addEventListener('click', () => setStep(current - 1));
  next.addEventListener('click', () => setStep(current + 1));
  root.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setStep(current - 1);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setStep(current + 1);
    }
  });

  setStep(1);
}

function initChapterNav(): void {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.chapter-nav a')];
  const sections = links
    .map((link) => document.querySelector<HTMLElement>(link.hash))
    .filter((section): section is HTMLElement => section !== null);

  if (!('IntersectionObserver' in window)) return;

  const clear = (): void => {
    for (const link of links) link.removeAttribute('aria-current');
  };
  const mark = (id: string): void => {
    for (const link of links) {
      if (link.hash === `#${id}`) {
        link.setAttribute('aria-current', 'location');
        const nav = link.parentElement;
        if (nav && nav.scrollWidth > nav.clientWidth) {
          const offset =
            link.getBoundingClientRect().left -
            nav.getBoundingClientRect().left -
            (nav.clientWidth - link.clientWidth) / 2;
          nav.scrollTo({
            left: nav.scrollLeft + offset,
            behavior: reduceMotion ? 'auto' : 'smooth',
          });
        }
      } else {
        link.removeAttribute('aria-current');
      }
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (entry.target.id === 'top') clear();
        else mark(entry.target.id);
      }
    },
    { rootMargin: '-30% 0px -60% 0px' },
  );

  for (const section of sections) observer.observe(section);
  const hero = document.querySelector('#top');
  if (hero) observer.observe(hero);
}

function initProgress(): void {
  const bar = document.querySelector<HTMLElement>('[data-progress]');
  if (!bar) return;

  const update = (): void => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = `${max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0}%`;
  };

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

function initLive(): void {
  const cards = new Map<StoreKey, HTMLElement>();
  const sample = {} as Record<StoreKey, ResultRow[]>;

  for (const store of STORES) {
    const card = liveCard(store.key);
    cards.set(store.key, card);
    renderHits(card, RECORDED[store.key], false);
    setStatus(card, 'sample');
    sample[store.key] = RECORDED[store.key];
  }

  const form = must<HTMLFormElement>('[data-query-form]');
  const input = must<HTMLInputElement>('#query');
  const statusLine = must<HTMLElement>('[data-retrieval-status]');
  const agreement = must<HTMLElement>('[data-agreement]');
  const submit = must<HTMLButtonElement>('button[type="submit"]', form);

  const initial = compareStores(sample);
  agreement.hidden = false;
  agreement.dataset.kind = initial.sameTop ? 'same' : 'split';
  agreement.textContent = `Sample data · ${
    initial.sameTop
      ? 'all three stores picked the same #1 article'
      : 'the stores picked different #1 articles'
  }. Top-3 overlap: ${initial.sharedTop3} of 3.`;

  for (const preset of document.querySelectorAll<HTMLButtonElement>('[data-query]')) {
    preset.addEventListener('click', () => {
      input.value = preset.dataset.query ?? '';
      statusLine.textContent = 'Preset loaded · press Run query to call the three APIs';
      input.focus();
    });
  }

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
    submit.textContent = 'Running…';
    statusLine.textContent = 'Connecting · asking all three APIs…';
    for (const store of STORES) {
      setStatus(cards.get(store.key) ?? liveCard(store.key), 'connecting');
    }

    const settled = await Promise.allSettled(
      STORES.map((store) => searchStore(store, query)),
    );
    const displayed = {} as Record<StoreKey, ResultRow[]>;
    let live = 0;

    settled.forEach((result, index) => {
      const store = STORES[index];
      if (!store) return;
      const card = cards.get(store.key) ?? liveCard(store.key);

      if (result.status === 'fulfilled') {
        live += 1;
        setStatus(card, 'live');
        renderHits(card, result.value, true);
        displayed[store.key] = result.value;
      } else {
        setStatus(card, 'offline');
        renderHits(card, RECORDED[store.key], true);
        displayed[store.key] = RECORDED[store.key];
      }
    });

    const { sameTop, sharedTop3 } = compareStores(displayed);
    const mode = live === STORES.length ? 'Live' : live === 0 ? 'Sample' : 'Mixed';
    agreement.hidden = false;
    agreement.dataset.kind = sameTop ? 'same' : 'split';
    agreement.textContent = `${mode} · ${
      sameTop
        ? 'all three stores picked the same #1 article'
        : 'the stores picked different #1 articles'
    }. Top-3 overlap: ${sharedTop3} of 3.`;

    statusLine.textContent =
      live === STORES.length
        ? `3/3 live · "${query}"`
        : live === 0
          ? `0/3 live · showing the recorded sample for "${SAMPLE_QUERY}"`
          : `${live}/3 live · unreachable cards show the recorded sample for "${SAMPLE_QUERY}"`;

    submit.disabled = false;
    submit.textContent = 'Run query';
    running = false;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void runQuery();
  });
}

for (const tour of document.querySelectorAll<HTMLElement>('[data-tour]')) {
  initTour(tour);
}
initChapterNav();
initProgress();
initLive();

reveal(must<HTMLElement>('.hero'));

const seen = new Set<Element>();
for (const chapter of document.querySelectorAll<HTMLElement>('.chapter')) {
  inView(
    chapter,
    () => {
      if (seen.has(chapter)) return;
      seen.add(chapter);
      reveal(chapter);
    },
    { amount: 0.15 },
  );
}
