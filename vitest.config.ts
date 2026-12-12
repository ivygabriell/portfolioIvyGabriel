/// <reference types="vitest/config" />
// Vitest com a configuração do Astro: https://docs.astro.build/en/guides/testing/
// Cobertura: https://vitest.dev/config/coverage
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      // Contam os src/**/*.ts (CONSTRAINTS.md, "Cobertura") e também .tsx, .mts, .cts, .js, .jsx, .mjs e .cjs,
      // os mesmos do scripts/cobertura-do-diff.mjs; arquivos sem teste entram com zero.
      include: ['src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'],
      reporter: ['text-summary', 'lcov'],
      reportsDirectory: 'coverage',
    },
  },
});
