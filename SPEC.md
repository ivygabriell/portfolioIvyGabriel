# Spec: Site Ivy Gabriel · V1

> **Suspenso em 2026-12-15.** A pessoa mudou o objetivo do site: de vender serviços para ser contratada como dev. Não construa nada a partir deste documento até a Lead reescrevê-lo com base nos requisitos novos (`processo/requisitos.md`).

Situação: **proposta**, à espera da aprovação da pessoa. As quatro decisões de hospedagem, domínio, medição e stack já foram tomadas por ela. Redigida pela Lead em 2026-12-11, com o guia do Product e o do Architect, a partir dos requisitos aprovados (`processo/requisitos.md`, PR #8 e PRs #10 a #13) e das telas registradas (`processo/telas/`, PR #14).

## Objetivo

Um site pessoal, em português e inglês, que apresenta a Ivy como Software Engineer para donos e gestores de negócios pequenos e médios, não técnicos, e os leva a pedir orçamento. O pedido nasce numa conversa no formato dos assistentes de IA, roteirizada nesta versão, e sai pelo WhatsApp ou pelo e-mail do próprio cliente.

- **Sucesso:** pedidos de orçamento por mês, contados pela Ivy no WhatsApp e no e-mail. O site mede só as visitas, sem cookies (R-10).
- **Requisitos desta versão:** R-01, R-02, R-03, R-04, R-06, R-07, R-10, R-14, R-15, R-16, R-17, R-18 e R-19, na ordem de construção de `processo/requisitos.md`.
- **Desenho:** as 50 telas de `processo/telas/`, com o contrato de cada tela em `processo/telas/design-system.md`. O código segue esse registro à risca: mobile-first (360 px primeiro) e "fugir do comum".

## Decisões da pessoa na spec (2026-12-11)

Escolhidas pela pessoa em 2026-12-11, na sessão da Lead, entre as opções com preço (decisões 23 a 26 de `processo/requisitos.md`). Preços consultados no mesmo dia em comparadores e páginas públicas; a pessoa confere o valor final na compra. Nenhuma sessão compra nem configura conta.

| Decisão | Escolha | Custo | Alternativas que saíram |
|---|---|---|---|
| Hospedagem | **Cloudflare Workers, com arquivos estáticos** | grátis | Netlify (limites mensais no plano grátis); GitHub Pages (não permite cabeçalhos HTTP, e a CSP e o HSTS do R-15 ficariam de fora); Vercel (o plano grátis proíbe uso comercial) |
| Domínio | **ivygabriel.com**, no Cloudflare Registrar (livre em 2026-12-11) | cerca de US$ 11,17 por ano | `ivygabriel.com.br` (R$ 40 por ano no Registro.br); `ivygabriel.dev` (US$ 12,20 na renovação) |
| Medição (R-10) | **Só visitas, com o Cloudflare Web Analytics** | grátis | Plausible Starter (US$ 9 por mês, eventos da conversa); medição própria num Worker (grátis, mas um ponto de entrada público a mais e sem painel) |
| Stack | **Astro com TypeScript**, proposta pela Lead | grátis | Eleventy (validação e TypeScript à mão); Next.js (manda React ao navegador sem necessidade); HTML e Vite (rotas por idioma e validação à mão) |

**Custo total:** cerca de US$ 11 por ano, do domínio.

Com a medição só de visitas, o R-10 foi reescrito: sai a lista de eventos da conversa, e nenhum dado da conversa vai à medição. Saber em que passo o cliente desiste volta como requisito novo, se a pessoa quiser.

## Tech Stack

- Astro na versão estável atual (7.x em 2026-12), saída `static`, com TypeScript em modo `strict`. A versão exata e a do Node (LTS atual) ficam fixadas em `package.json` e `.nvmrc` pela primeira tarefa, conferidas na documentação oficial.
- Conteúdo em coleções do Astro com esquemas Zod (R-04): serviços, projetos, "para quem eu trabalho", passos e textos do site, cada item com `pt` e `en`.
- JavaScript do navegador em TypeScript puro, sem framework de interface: a conversa (R-06), a faixa com pausa (R-17), as animações de rolagem e o "copiar e-mail". Cada parte só carrega onde é usada.
- Medição: o script do Cloudflare Web Analytics, só na produção, por arquivo externo.
- Fontes Unbounded e Instrument Sans (OFL) servidas pelo próprio site, sem Google Fonts.
- Tokens de `processo/telas/tokens.json` convertidos em propriedades CSS por um script do build. O CSS nunca repete um valor à mão.
- Vídeo do topo e imagens servidos pelo próprio site, com pôster, `preload="none"` no vídeo e formatos modernos (AVIF ou WebP) nas imagens.
- Dependências novas além destas passam pela Lead (ver Fronteiras).

## Commands

Definidos pela primeira tarefa e registrados em `processo/DESENVOLVIMENTO.md`:

```
Instalar:        npm ci
Servidor local:  npm run dev
Tipos e lint:    npm run check     (astro check, eslint e prettier --check)
Testes:          npm test          (vitest run)
Testes de tela:  npm run test:e2e  (playwright, celular 360 × 640 primeiro, depois 1280 × 720)
Build:           npm run build     (valida o conteúdo e gera dist/)
Metas:           npm run lhci      (Lighthouse CI no perfil de celular, contra as metas do CONSTRAINTS.md)
```

O CI roda `check`, `test`, `build`, `test:e2e` e `lhci` em todo PR, no job "Testes, tipos e build".

## Project Structure

```
src/
  content/              conteúdo do site, por coleção (pt e en em cada item)
  content.config.ts     esquemas Zod e validações do R-04
  pages/[lang]/         index.astro e privacidade.astro, para pt e en (R-02, R-16)
  components/           uma pasta por seção da página e pelos componentes do design-system.md
  conversa/             motor roteirizado, estado em memória, montagem das URLs (R-06)
  styles/               tokens.css gerado, base e utilitários
public/
  _headers              CSP e cabeçalhos de segurança
  _redirects            redirecionamentos fixos ("/" e caminhos antigos para /pt)
  fontes/, midia/       fontes e mídia servidas pelo próprio site
scripts/                gerar tokens.css a partir de processo/telas/tokens.json
tests/
  unit/                 funções puras (montagem da mensagem, validação do conteúdo)
  e2e/                  fluxos e estados das telas, acessibilidade (axe), sem JavaScript
  fixtures/             conteúdo com número e e-mail falsos
wrangler.jsonc          configuração da hospedagem (área "infraestrutura")
```

## Code Style

TypeScript estrito, funções puras onde houver regra, nomes em português como no domínio do projeto, e nada de `any`. Exemplo do tom esperado:

```ts
// src/conversa/montar-envio.ts
export function montarEnvio(respostas: Respostas, destino: Destino, idioma: Idioma): Envio {
  const texto = montarTexto(respostas, idioma);
  return {
    whatsapp: destino.numero
      ? `https://wa.me/${destino.numero}?text=${encodeURIComponent(texto)}`
      : null,
    email: `mailto:${destino.email}?subject=${encodeURIComponent(assunto(idioma))}` +
      `&body=${encodeURIComponent(texto).replace(/%0A/g, '%0D%0A')}`,
  };
}
```

- O destino (número e e-mail) vem só da configuração e do conteúdo, nunca das respostas (R-06).
- Componentes `.astro` sem `<script>` em linha: o JavaScript vai em arquivos, para a CSP não precisar de `unsafe-inline`.
- Formatação pelo Prettier e regras do ESLint, sem desativar regra para um caso passar.

## Testing Strategy

- **Unitários (Vitest):** montagem da mensagem e das URLs, com respostas maliciosas (`&`, `?`, `#`, quebras de linha, emoji, texto longo); validação do conteúdo, com uma fixture por regra do R-04; o script de medição só no build de produção (R-10).
- **De tela (Playwright):** cada estado das telas registradas, primeiro em 360 × 640, depois em 1280 × 720: os 9 estados da conversa, foco e teclado, `prefers-reduced-motion`, a página sem JavaScript, "copiar e-mail" com sucesso e com erro, idiomas e redirecionamentos (inclusive `//evil.com`); nenhuma requisição leva as respostas da conversa, com textos sentinela (R-06 e R-10).
- **Acessibilidade:** axe-core em cada página e em cada estado da conversa, com zero violações de WCAG 2.2 AA.
- **Cabeçalhos:** teste que lê `dist/` e confere a CSP e os cabeçalhos de `_headers`, e que nenhum HTML tem `<script>` em linha.
- **Desempenho:** Lighthouse CI no perfil de celular, com as metas do `CONSTRAINTS.md`.
- Teste primeiro em toda mudança de comportamento; os critérios `[auto]` de `processo/requisitos.md` viram testes um a um. O número e o e-mail reais nunca aparecem em teste nem em log.

## Publicação e configuração

- **Duas branches:** a `main` recebe os PRs, como hoje, e gera só uma prévia na Cloudflare. A produção sai de uma branch `producao`. **Publicar é um PR da `main` para a `producao`**, que pede a aprovação da pessoa (publicação em produção). Assim, integrar na `main` continua sem portão, e nada vai ao ar sem ela (resolve a issue #7). `merge_publica` continua `false` para a `main`.
- **Número de WhatsApp:** variável `WHATSAPP_NUMERO`, só dígitos, definida pela pessoa no painel da Cloudflare, **só no ambiente de produção**. As prévias saem sem o número e mostram só o e-mail (estado 07 da conversa). Sem número e sem e-mail, o build falha (R-04).
- **Endereço do site:** `SITE_URL` em `astro.config`, público, usado nas URLs absolutas do R-07.
- **Medição:** o Cloudflare Web Analytics, ativado pela pessoa no painel. O identificador público do site entra pela variável `CF_ANALYTICS_TOKEN`, só na produção; o domínio do script e o do envio entram na CSP (`script-src` e `connect-src`), também só na produção.
- **Conta e DNS (R-15):** 2FA, bloqueio de transferência, DNSSEC, SPF `-all`, DMARC `reject` e MX nulo enquanto não houver e-mail no domínio; o HSTS entra depois de a pessoa confirmar que o HTTPS está estável. A pessoa faz essa configuração, com um roteiro escrito pela Lead.
- O primeiro PR depois desta spec põe na área "regras" de `processo/aprovacoes.json` os arquivos que sustentam as metas, listados no `CONSTRAINTS.md` (`wrangler.jsonc`, `public/_headers`, a configuração das ferramentas, os workflows e os testes de segurança). É mudança de regras, com a aprovação da pessoa.

## Boundaries

- **Sempre:** seguir o desenho registrado e o `CONSTRAINTS.md`; teste antes do código; mobile-first; rodar `check`, `test` e `build` antes do commit; validar o conteúdo no build; tratar resposta do cliente como texto não confiável.
- **Perguntar antes (à Lead):** dependência nova; mudança de desenho, mesmo pequena; qualquer `<script>` ou estilo em linha; qualquer domínio novo na CSP; mudança no CI ou na configuração da hospedagem (pede a pessoa).
- **Nunca:** número de WhatsApp, e-mail pessoal ou token no repositório, em teste ou em log; cookies ou armazenamento local com dados da conversa; enviar dados antes do clique em enviar; fontes, scripts ou mídia de terceiros fora da medição aprovada; afrouxar meta do `CONSTRAINTS.md` ou desativar teste para passar; publicar sem a aprovação da pessoa.

## Success Criteria

- Todos os critérios `[auto]` dos requisitos desta versão passam no CI, e os `[manual]` estão registrados nas issues.
- As telas construídas batem com as capturas de `processo/telas/` em 360 e 1280, conferidas pela Lead (e pelo Designer quando houver dúvida).
- Zero violações do axe (WCAG 2.2 AA) em todas as páginas e estados.
- As metas de desempenho do `CONSTRAINTS.md` passam no perfil de celular. Os números estão no `CONSTRAINTS.md`: LCP até 2,5 s, CLS até 0,1, TBT até 200 ms no laboratório (o INP de visitas reais é acompanhado depois da publicação) e JavaScript da página inicial até 50 KB comprimido.
- A CSP sem `unsafe-inline` em `script-src` e os cabeçalhos do R-15 estão no ar, conferidos por teste e na produção.
- O site está no domínio escolhido, em `/pt` e `/en`, publicado por um PR da `main` para a `producao` com a aprovação da pessoa.

## Out of Scope (Deferred)

- O assistente de IA e a ligação da conversa com ele: tarefa futura e Profunda, com contrato próprio (R-06, "Para o contrato futuro com a IA").
- Guardar conversas, CRM, painel de conteúdo, blog e preço no site.
- Eventos da conversa na medição (abertura, passo, envio e desistência por passo): voltam como requisito novo, com a escolha da ferramenta e o custo.
- HSTS com `preload`: depois de meses com o HTTPS estável.
- Segundo domínio com redirecionamento (`.com.br` ou `.com`).

## Open Questions

1. Conteúdo real, que a primeira publicação precisa: frase do topo, vídeo do topo, foto, imagens dos projetos e os projetos prontos, textos dos quatro serviços, endereço do e-mail profissional e o prazo de guarda dos dados no aviso de privacidade (R-16). A construção começa com o conteúdo de exemplo e troca depois.
2. As cinco perguntas do roteiro da conversa (R-06): as propostas valem até a pessoa ajustar.
