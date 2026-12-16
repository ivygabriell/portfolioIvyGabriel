// Vite e Vitest numa configuração só.
// Referências: https://vite.dev/config/ e https://vitest.dev/config/
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  build: {
    // Nenhum ativo embutido como data: (CONSTRAINTS.md, "Nada em linha").
    assetsInlineLimit: 0,
  },
  test: {
    // Os testes das seções ficam ao lado do componente, em src/ (SPEC.md).
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      // Arquivo de src/ sem teste entra com zero. As extensões são as mesmas do
      // scripts/cobertura-do-diff.mjs.
      include: ['src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'],
      reporter: ['text-summary', 'lcov'],
      reportsDirectory: 'coverage',
    },
  },
});
