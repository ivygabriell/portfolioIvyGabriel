// Vite e Vitest numa configuração só.
// Referências: https://vite.dev/config/ e https://vitest.dev/config/
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { TESTES_DO_VITEST } from './scripts/regras-do-piso.mjs';

export default defineConfig({
  plugins: [react()],
  build: {
    // Nenhum ativo embutido como data: (CONSTRAINTS.md, "Nada em linha").
    assetsInlineLimit: 0,
    // O que vai para o navegador. O HTML sai do src/gerar.tsx, pelo scripts/build.mjs.
    rolldownOptions: {
      // O idioma é um script à parte, sem React: a raiz não espera o React para escolher o
      // idioma (SPEC.md, "Idiomas").
      input: {
        ilhas: 'src/ilhas/ilhas.tsx',
        idioma: 'src/idiomas/navegador.ts',
        estilos: 'src/estilos/tokens.css',
      },
    },
  },
  test: {
    // Os testes das seções ficam ao lado do componente, em src/ (SPEC.md). As buscas do
    // piso acusam um teste fora desta lista.
    include: TESTES_DO_VITEST,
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
