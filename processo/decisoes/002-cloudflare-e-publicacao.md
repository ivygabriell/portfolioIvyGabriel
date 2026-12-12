# ADR 002: Cloudflare Workers e publicação pela branch `producao`

## Status

Aceita

## Data

2026-12-11

## Contexto

O site precisa de cabeçalhos HTTP próprios: a CSP, os cabeçalhos de segurança do R-15 e, mais tarde, o HSTS. Precisa também de domínio próprio e de custo baixo. A pessoa quer publicar logo e melhorar aos poucos, mas nada pode ir ao ar sem ela (issue #7).

A Lead integra na `main` os PRs fora da lista do aprovo. Se a `main` publicasse, cada integração seria uma publicação em produção, e todas pediriam a pessoa.

A pessoa escolheu a hospedagem e o domínio em 2026-12-11 (decisões 23 e 24 de `processo/requisitos.md`), com os preços consultados no mesmo dia.

## Decisão

- **Hospedagem:** Cloudflare Workers, com arquivos estáticos, no plano gratuito. Os cabeçalhos vêm de `public/_headers` e os redirecionamentos de `public/_redirects`, gerados por ambiente.
- **Domínio:** `ivygabriel.com`, no Cloudflare Registrar, registrado pela pessoa. Custa cerca de US$ 11 por ano.
- **Duas branches:**
  - a `main` recebe os PRs e gera só uma prévia;
  - a produção sai da branch `producao`.
- **Publicar é um PR da `main` para a `producao`.** Esse PR sempre pede a aprovação da pessoa (`bases_que_publicam` em `processo/aprovacoes.json`, desde o PR #40). O `merge_publica` continua `false` para a `main`.
- **Configuração da publicação:**
  - `AMBIENTE` (`previa` ou `producao`) decide o `noindex` e os domínios da medição na CSP.
  - O número de WhatsApp entra pela variável `WHATSAPP_NUMERO`, só no ambiente de produção, definida pela pessoa no painel. Nunca vai ao repositório.
- **Conta e DNS (R-15):** a pessoa faz a configuração, com um roteiro escrito pela Lead:
  - 2FA, bloqueio de transferência e DNSSEC;
  - SPF `-all`, DMARC `reject` e MX nulo;
  - a ofuscação de e-mail, o Rocket Loader e a injeção automática da medição desligados.

## Alternativas consideradas

### Netlify

- Prós: cabeçalhos e prévias por PR.
- Contras: limites mensais no plano grátis.
- Rejeitada: risco de cobrança ou de site fora do ar num pico de visitas.

### GitHub Pages

- Prós: grátis e no mesmo lugar do código.
- Contras: não permite cabeçalhos HTTP.
- Rejeitada: a CSP e o HSTS do R-15 ficariam de fora.

### Vercel

- Prós: prévias por PR.
- Contras: o plano grátis proíbe uso comercial.
- Rejeitada: o site vende serviços.

### Publicar direto da `main`

- Prós: um passo a menos.
- Contras: todo merge na `main` publicaria.
- Rejeitada: cada integração pediria a pessoa, ou algo iria ao ar sem ela.

## Consequências

- A Lead continua integrando na `main` sem portão. Só o PR para a `producao` espera a pessoa.
- A linha "Publicado igual ao build" do `CONSTRAINTS.md` só se prova com a conta e a prévia publicadas. Ela entra na primeira publicação (T20), com `scripts/conferir-publicacao.mjs`.
- O que a Cloudflare faz de fato fica para a T02, que confere na documentação oficial:
  - se o `_headers` vale para a 404 e para os redirecionamentos;
  - se o Workers Builds dá variáveis diferentes por branch.
  Se a plataforma não permitir uma meta, a exceção vai à pessoa.
- A configuração da hospedagem (`wrangler.jsonc`, `public/_headers`, `public/_redirects`) está na área "regras" de `processo/aprovacoes.json`, e mudá-la pede a pessoa.
- Sair da Cloudflare depois pede refazer os cabeçalhos, o DNS e o registro do domínio. Por isso este ADR.
