# ADR 001: Astro estático, com TypeScript estrito e sem ilhas

## Status

Aceita

## Data

2026-12-11

## Contexto

O site é pessoal, em português e inglês, para clientes não técnicos que chegam pelo celular (`SPEC.md`). O conteúdo muda pouco e é trocado por arquivo, sem painel (R-04). A interação é pequena: a conversa roteirizada (R-06), a faixa com pausa (R-17), as animações de rolagem e o "copiar e-mail".

As metas do `CONSTRAINTS.md` puxam para pouco JavaScript e nada em linha:

- até 50 KB de JavaScript comprimido na abertura;
- LCP até 2,5 s no perfil de celular;
- uma CSP sem `unsafe-inline`.

A pessoa escolheu a stack em 2026-12-11 (decisão 26 de `processo/requisitos.md`), entre as opções que a Lead levou com os custos.

## Decisão

Usar o **Astro 7** com saída `static` e **TypeScript estrito**: o `tsconfig.json` estende `astro/tsconfigs/strict`, e o `astro check` roda no fim da tarefa e no CI.

- O JavaScript do navegador fica em módulos `.ts`, importados por `<script>` sem atributos, que o Astro processa e serve como arquivo. Nada de ilhas `client:*` nem de framework de interface.
- O `astro.config.mjs` fixa `build.inlineStylesheets: 'never'` e `vite.build.assetsInlineLimit: 0`, para não gerar estilo em linha nem ativo embutido como `data:`.
- O conteúdo fica em coleções com esquemas Zod. O build falha quando o conteúdo está errado (R-04).
- As versões ficam fixas no `package.json` e no `package-lock.json`, e o Node pelo `.nvmrc` (26, a LTS de 2026-12).
- O TypeScript é o 6.0.3, não o 7: o `typescript-eslint` 8.75 aceita até o `<6.1.0`, e o `@astrojs/check` 0.9.12 aceita até o 6.

Referências:

- https://docs.astro.build/en/guides/typescript/
- https://docs.astro.build/en/reference/configuration-reference/

## Alternativas consideradas

### Eleventy

- Prós: estático e leve.
- Contras: a validação do conteúdo e o TypeScript ficariam à mão.
- Rejeitada: o R-04 pede que o build falhe com conteúdo errado, e o Astro já traz isso nas coleções.

### Next.js

- Prós: ecossistema grande.
- Contras: manda React ao navegador sem necessidade.
- Rejeitada: estoura o orçamento de JavaScript e complica a CSP.

### HTML e Vite

- Prós: controle total, sem framework.
- Contras: as rotas por idioma (R-02) e a validação do conteúdo ficariam à mão.
- Rejeitada: mais código próprio para manter, sem ganho para quem visita.

## Consequências

- O site é HTML pronto na CDN, sem servidor. A conversa roda inteira no navegador, em memória (R-06).
- Toda interação nasce como módulo `.ts` testável pelo Vitest. A cobertura do diff conta os arquivos de `src/` com as extensões `.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx`, `.mjs` e `.cjs`, e uma busca no CI confere que o `<script>` de um `.astro` só importa.
- A T02 confere que o Astro gera a saída sem nada em linha. Se não gerar, a decisão volta à pessoa antes da construção.
- Trocar de framework depois é caro, porque as rotas, as coleções e os componentes são do Astro. Por isso este ADR.
