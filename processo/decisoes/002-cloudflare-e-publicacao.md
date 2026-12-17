# ADR 002: Cloudflare Workers e publicação pela branch `producao`

## Status

Aceita

## Data

2026-12-11 (decisão da pessoa), mantida na aprovação do `SPEC.md` em 2026-12-15 (PR #46).

## Contexto

O site é estático e precisa de cabeçalhos HTTP próprios: a CSP e os outros cabeçalhos de segurança do `CONSTRAINTS.md`. Precisa também de domínio próprio (R-15) e de custo baixo.

A Lead integra na `main` os PRs que não esperam a pessoa. Se a `main` publicasse, cada integração seria uma publicação em produção.

## Decisão

- **Hospedagem:** Cloudflare Workers, só com arquivos estáticos, no plano gratuito. Os cabeçalhos saem do arquivo `_headers`, e os redirecionamentos, do `_redirects`.
- **Domínio:** `ivygabriel.com`, no Cloudflare Registrar, registrado pela pessoa. Custa cerca de US$ 11 por ano.
- **Duas branches:** a `main` recebe os PRs e gera só prévias, fora dos buscadores. A produção sai da `producao`.
- **Publicar é um PR da `main` para a `producao`**, que sempre pede a aprovação da pessoa.
- **Variáveis do build:**
  - `AMBIENTE`, com o valor `previa` ou `producao`;
  - `SITE_URL`;
  - `CF_ANALYTICS_TOKEN`, um identificador público que só existe na produção (ADR 003).
- **Conta e DNS:** a pessoa configura, com um roteiro escrito pela Lead. Nenhuma sessão compra nem configura conta.

## Alternativas consideradas

As alternativas de hospedagem e de domínio são as que a pessoa viu em 2026-12-11, com os limites e os preços daquele dia.

### Netlify

- Prós: aceita cabeçalhos próprios.
- Contras: limites mensais no plano grátis.
- Rejeitada: pelos limites.

### GitHub Pages

- Prós: grátis e no mesmo lugar do código.
- Contras: não permite cabeçalhos HTTP próprios.
- Rejeitada: os cabeçalhos de segurança ficariam de fora.

### Vercel

- Prós: prévias por PR.
- Contras: o plano grátis proíbe uso comercial.
- Rejeitada: na época, o site venderia serviços. Esse motivo deixou de valer em 2026-12-15, e a pessoa manteve a Cloudflare.

### Os domínios `ivygabriel.com.br` e `ivygabriel.dev`

- `ivygabriel.com.br` custava R$ 40 por ano, no Registro.br.
- `ivygabriel.dev` custava US$ 12,20 na renovação.
- Rejeitados: a pessoa escolheu o `.com`.

### Publicar direto da `main`

- Prós: um passo a menos.
- Contras: toda integração na `main` iria ao ar.
- Rejeitada: cada integração pediria a pessoa, ou algo seria publicado sem ela.

## Consequências

- Voltar atrás é reverter o PR na `producao`, o que publica a versão anterior.
- A branch `producao` ainda não existe. Antes da primeira publicação, a pessoa decide o portão de produção (issue #41).
- A linha "Publicado igual ao build" do `CONSTRAINTS.md` só se prova com a conta e a prévia publicadas.
- A T02 confirma na documentação oficial o que a Cloudflare faz de fato, como aplicar o `_headers` à página 404. Se a plataforma não permitir uma meta, a decisão vai à pessoa.
- Mudar a hospedagem depois pede refazer os cabeçalhos, os redirecionamentos, o DNS e a medição.

## Fontes

Consultadas em 2026-12-15, na spec:

- Cabeçalhos: https://developers.cloudflare.com/workers/static-assets/headers/
- Redirecionamentos: https://developers.cloudflare.com/workers/static-assets/redirects/
- Branches e prévias: https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/
