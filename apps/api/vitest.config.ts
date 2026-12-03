import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/unit/**/*.test.ts', 'test/http/**/*.test.ts'],
    passWithNoTests: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      // Adapters are proven by the contract suite, not by line coverage (ADR 0027).
      include: ['src/core/**/*.ts', 'src/http/**/*.ts', 'src/config.ts', 'src/corpus.ts'],
      exclude: ['src/**/*.d.ts'],
      thresholds: { lines: 80 },
    },
  },
});
