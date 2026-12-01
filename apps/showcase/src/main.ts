const root = document.querySelector<HTMLDivElement>('#app');

if (!root) {
  throw new Error('Missing #app element');
}

root.innerHTML = `
  <section class="intro">
    <p class="eyebrow">one query · three stores</p>
    <h1>rag-three-ways</h1>
    <p class="lede">
      The same retrieval pipeline, the same embeddings, and the same API
      against PostgreSQL, MongoDB, and Qdrant.
    </p>
    <p class="note">The animated walkthrough arrives in the showcase stage.</p>
  </section>
`;
