// Configuração do Astro: site estático, sem ilhas e sem nada em linha (ADR 001).
// Referência: https://docs.astro.build/en/reference/configuration-reference/
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  build: {
    // A CSP do site não aceita estilo em linha (CONSTRAINTS.md, "Nada em linha").
    inlineStylesheets: 'never',
  },
  vite: {
    build: {
      // Nenhum ativo embutido como data: (CONSTRAINTS.md, "Nada em linha").
      assetsInlineLimit: 0,
    },
  },
});
