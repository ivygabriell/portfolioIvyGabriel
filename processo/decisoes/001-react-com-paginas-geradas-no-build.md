# ADR 001: React com páginas geradas no build

## Status

Aceita

## Data

2026-12-15 (decisão da pessoa, na aprovação do `SPEC.md`, PR #46). Versões fixadas em 2026-12-16, na T01.

## Contexto

O site é um portfólio em português e inglês, para a Ivy ser chamada para entrevistas de dev full stack júnior, com Java e React. O próprio site é prova: quem avalia pode abrir o repositório.

O conteúdo muda pouco e entra por arquivo (R-04). A interação é pequena, como "copiar e-mail". As metas do `CONSTRAINTS.md` pedem:

- até 100 KB de JavaScript comprimido na abertura, com o script da medição incluído;
- LCP até 2,5 s no perfil de celular;
- uma CSP sem `unsafe-inline`.

## Decisão

Usar **React 19 com TypeScript estrito e Vite 8**:

- as páginas são geradas no build, com `prerenderToNodeStream`, de `react-dom/static`;
- no navegador, o React roda só nas partes interativas ("ilhas"), com `hydrateRoot`;
- o conteúdo é validado no build com Zod;
- não há servidor. Java não entra no site: aparece nos projetos e nas habilidades.

Na fundação (T01) entram as ferramentas e uma página provisória. A geração das páginas e as ilhas são da T02.

**Configuração:**

- Um `tsconfig.json` só, sem `references`, com `strict` e `noUncheckedIndexedAccess`. Ele cobre `src/`, `conteudo/`, `scripts/` e `tests/`, inclusive os `.mjs` de `scripts/`.
- `build.assetsInlineLimit: 0` no Vite, para nenhum ativo virar `data:`.
- Versões exatas no `package.json`, com o `package-lock.json`, e o Node no `.nvmrc` (26.15.0, LTS).

**Versões que não são as mais novas:**

| Pacote | Versão | Por quê |
|---|---|---|
| TypeScript | 6.0.3 | o `typescript-eslint` 8.76.0 aceita `>=4.8.4 <6.1.0`; o TypeScript 7 fica de fora |
| ESLint | 9.39.5 | o `eslint-plugin-jsx-a11y` 6.10.2, a versão mais nova, declara suporte só até o ESLint 9 |

## Alternativas consideradas

### React só no build, e TypeScript puro no navegador

- Prós: cabe em 50 KB de JavaScript.
- Contras: o site deixa de mostrar React em uso.
- Rejeitada: React em uso é o que a vaga pede.

### React Router no modo framework

- Prós: gera páginas estáticas.
- Contras: usa scripts em linha e pede um `nonce` para a CSP.
- Rejeitada: numa página estática não há como gerar um `nonce` por visita.

### Next.js

- Prós: muito usado no mercado.
- Contras: traz um servidor de que o site não precisa.
- Rejeitada: além disso, não está no roadmap de estudos da pessoa.

### Astro, com ou sem React

- Prós: bom para sites estáticos. Era a escolha de 2026-12-11, quando o site vendia serviços.
- Contras: não está no roadmap de estudos da pessoa.
- Rejeitada: o objetivo do site mudou em 2026-12-15. A fundação em Astro (PR #44) não foi integrada.

### ESLint 10 com a compatibilidade forçada, ou com um fork do plugin

- Prós: uma linha do ESLint com suporte.
- Contras: `overrides` afirma uma compatibilidade que o `eslint-plugin-jsx-a11y` não declara; o fork troca o plugin nomeado no `CONSTRAINTS.md`.
- Rejeitada pela Lead em 2026-12-16.

## Consequências

- O projeto mantém um script próprio e curto, que gera as páginas e o mapa do site. O guia do Vite descreve esse caminho e avisa que é uma API de baixo nível.
- No protótipo de 2026-12-15, o React, um botão e o script da medição somaram 77 KB comprimidos. Sobram cerca de 23 KB para o código do site.
- **O ESLint 9 está fora do suporte desde 2026-08-06** e não recebe mais correções. Ele roda só no desenvolvimento e no CI, sobre o código do projeto, e não vai para o site. A condição para subir ao ESLint 10 é o `eslint-plugin-jsx-a11y` declarar suporte a ele.
- O TypeScript sobe quando o `typescript-eslint` aceitar a versão nova.
- Com um `tsconfig` só, o código de `src/` enxerga também os tipos do Node. Um `process` no código do navegador passa no `tsc`, e quem pega são os testes de tela (T03).

## Fontes

Consultadas em 2026-12-15 e 2026-12-16:

- React, geração estática: https://react.dev/reference/react-dom/static/prerenderToNodeStream
- React, hidratação: https://react.dev/reference/react-dom/client/hydrateRoot
- Vite, pré-renderização: https://vite.dev/guide/ssr#pre-rendering-ssg
- Vite, `assetsInlineLimit`: https://vite.dev/config/build-options#build-assetsinlinelimit
- typescript-eslint, versões aceitas: https://typescript-eslint.io/users/dependency-versions/
- ESLint, linhas com suporte: https://eslint.org/version-support/
- eslint-plugin-jsx-a11y, `peerDependencies`: https://github.com/jsx-eslint/eslint-plugin-jsx-a11y/blob/main/package.json
