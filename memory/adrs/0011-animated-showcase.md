# 0011. Animated arcade showcase

- Status: Accepted
- Date: 2026-12-02
- Deciders: Christian Torrealba
- Supersedes: —

## Context

The repository is a portfolio piece. A static README explains the architecture, but it does not
show the pipeline or the side-by-side behaviour. The showcase should communicate the system as a
system: corpus in, chunks and vectors, three stores, ranked results out.

## Decision

- One page, scrolled as a sequence of scenes: pipeline, chunking, the three vaults, and retrieval.
- Arcade/pixel visual language with original SVG art. No copyrighted sprites.
- **Vanilla TypeScript + Motion** for animation, bundled with esbuild. No React, no Vite, no
  Three.js, no WebGL.
- The retrieval scene calls the three APIs (`3001`, `3002`, `3003`) with the same query and shows
  the three ranked lists side by side.
- If an API is unreachable, the scene falls back to a recorded result and says so. The page never
  depends on a live backend to explain the concept.
- `prefers-reduced-motion` disables animation and shows the final state.
- Served by nginx from the Docker `showcase` target.

## Consequences

- One dependency (Motion) and one build file. The barrier to contributing is low.
- Pixel art is hand-authored SVG, which is slow to produce but license-safe and crisp.
- Live results require all three APIs; the fallback keeps the page honest when they are down.
- A richer 3D or canvas visualization is explicitly out of scope.
