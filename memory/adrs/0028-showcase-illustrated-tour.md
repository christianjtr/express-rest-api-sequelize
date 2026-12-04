# 0028. Illustrated showcase with arcade accents

- Status: Accepted
- Date: 2026-12-03
- Deciders: Christian Torrealba
- Supersedes: ADR 0011 (visual language and scene structure only)

## Context

ADR 0011 set an arcade/pixel showcase: a dark page, scanlines, small monospace copy, and a
sequence of dense scenes. It gave the project an identity, but the atmosphere competed with the
explanation. The comparison is didactic, and a reader should understand the pipeline without
knowing what "384-dimensional embedding" means before they start.

The reference for the next iteration is an illustrated, step-through lesson: a warm reading
surface, one large diagram per idea, a short caption beside it, and visible progress. The
strengths of the first version stay: one page, vanilla TypeScript + Motion, live calls to the
three APIs, a recorded fallback, and reduced-motion support.

## Decision

- **Warm paper base, neon accents.** Paper and ink carry the reading surface. The existing store
  colours (blue, green, pink) and yellow stay as accents on borders, dots, bars, and buttons.
  Full-screen scanlines and glow are removed. Neon covers a small part of the page, never body
  text.
- **Six chapters plus a hero:** the loop, chunking, embeddings, the three stores, live retrieval,
  and the system behind them. Each chapter has one dominant visual, a short English caption, and
  an "In plain words" callout.
- **Original SVG diagrams with thick ink outlines** and pastel fills: three shelves, a pipeline,
  a cut article, a schematic meaning map, one mini diagram per store, an architecture map, and a
  request sequence. No external art.
- **The last chapter is static documentation.** Two hand-authored diagrams show one API image
  deployed three times and the full browser → API → store request path, including the recorded
  sample fallback. They add no runtime behaviour and read without JavaScript.
- **Step-through controls for the loop, chunking, and embeddings.** A small stepper changes the
  highlighted part of the diagram and its caption. Captions are readable without JavaScript; the
  controls are buttons with an `aria-live` announcement and keyboard support.
- **The retrieval chapter stays live.** It sends one query to the three APIs, shows the top three
  hits, and reports whether the stores agree on the #1 article. Rank is the comparable signal;
  scores remain store-native. The committed sample still covers offline use.
- **Vanilla TypeScript + Motion + esbuild remains.** No React, Vite, router, WebGL, new
  dependency, dark-mode toggle, or i18n. Copy stays in English (ADR 0012).
- **No new retrieval features.** The meaning map is a hand-authored illustration, not a real 2D
  projection; the deferred projection and the six-lesson course remain deferred (ADR 0012). There
  is no live answer panel; the answer step is explained with a static cited example.

## Consequences

- The page is easier to read and better suited to a portfolio review; the arcade identity survives
  as accents rather than atmosphere.
- More hand-authored HTML, CSS, and SVG to maintain. Visual changes are verified manually at
  desktop, tablet, and phone widths; there are no screenshot tests.
- The story remains honest: rank is comparable, scores are not; the map is labelled as an
  illustration; the fallback says when it is sample data. The architecture diagrams must be kept
  in step with `docs/architecture.md` by hand.
- ADR 0011's technical decisions (one page, vanilla stack, live calls, fallback, reduced motion)
  remain in force. Only its visual language and scene structure are replaced.
