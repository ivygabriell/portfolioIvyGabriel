# Spec: Portfólio Ivy Gabriel · V1

Situação: **aprovada** pela pessoa em 2026-12-15, na sessão da Lead (PR #46). Redigida pela Lead no mesmo dia, a partir dos requisitos aprovados também em 2026-12-15 (`processo/requisitos.md`, PR #45). Substitui a spec da venda de serviços (PR #16), que está no histórico do Git.

## Objetivo

Um portfólio pessoal, em português e inglês, que leva recrutadores e líderes técnicos a chamar a Ivy para uma entrevista de dev full stack júnior, com Java e React, remota ou híbrida.

- **Quem usa:** quem chega pelo LinkedIn, pelo currículo ou por uma candidatura e decide em cerca de 30 segundos se continua.
- **Sucesso:** entrevistas por mês, contadas pela Ivy. O site mede só visitas (R-10).
- **Requisitos desta versão:** R-01, R-02, R-03, R-04, R-05, R-06, R-07, R-10, R-11, R-12, R-15, R-19, R-30, R-33, R-36, R-37 e R-38.
- **O próprio site é prova:** quem avalia pode abrir o repositório. O código precisa ser simples de ler e de explicar numa entrevista, sem abrir mão dos princípios de engenharia, que a pessoa ainda vai definir.
- **Desenho:** a identidade nova, aprovada pela pessoa em 2026-12-24 e registrada em `processo/telas/`. A "Bancada" sai da `main`; a etiqueta `bancada-2026-12-24` guarda o último estado dela.

## Decisões da pessoa

**Já tomadas:**

| Decisão | Escolha | Custo | Data |
|---|---|---|---|
| Stack | as tecnologias que ela estuda; aqui, React e TypeScript | grátis | 2026-12-15 |
| Hospedagem | Cloudflare Workers, só com arquivos estáticos | grátis | 2026-12-11 |
| Domínio | `ivygabriel.com`, no Cloudflare Registrar | cerca de US$ 11 por ano | 2026-12-11 |
| Medição | Cloudflare Web Analytics, só visitas | grátis | 2026-12-11 |

**Confirmadas na aprovação desta spec (2026-12-15):**

1. **React também no navegador.** As partes interativas usam React, e não só a geração das páginas. O preço é o limite de JavaScript na abertura, que passa de **50 KB para 100 KB** comprimidos. Os motivos e os números estão em "Por que React assim".
2. **O que foi feito com IA fica dito.** O `README.md` explica como o site foi construído e o que a IA gerou.

A mudança do limite entra no `CONSTRAINTS.md` num PR próprio, com a aprovação dela.

## Tech Stack

Versões estáveis em 2026-12-15. A tarefa de fundação fixa as versões exatas no `package.json` e no `.nvmrc`.

| Parte | Escolha |
|---|---|
| Interface | React 19 com TypeScript em modo `strict` |
| Build | Vite 8, com `@vitejs/plugin-react` |
| Páginas | geradas no build com `prerenderToNodeStream`, de `react-dom/static` |
| Interação | `hydrateRoot` só nas partes interativas ("ilhas") |
| Conteúdo | um arquivo por item, validado no build com Zod 4 |
| Estilo | CSS comum, um arquivo por componente, com o nome dele como prefixo das classes (`src/estilos/regras-do-css.test.ts`), e propriedades CSS geradas dos tokens do desenho. O motivo de não usar CSS Modules está no PR #133 |
| Testes | Vitest, Testing Library, Playwright e axe |
| Qualidade | ESLint (com as regras de hooks e de acessibilidade do React), Prettier, gitleaks, osv-scanner e Lighthouse CI |

- **Java não entra no site.** Nenhum requisito precisa de servidor, e um servidor traria custo, manutenção e risco sem ganho para quem visita. Java e Spring aparecem nos projetos (R-03) e nas habilidades (R-11).
- **Sem biblioteca de animação, de estado ou de componentes.** O movimento usa CSS primeiro. O que o CSS não faz (a caixa das habilidades, os olhos, o crachá) usa código próprio e curto. Se não couber no limite, muda o efeito.
- As fontes são servidas pelo próprio site. A identidade nova define quais.

### Por que React assim

A Lead montou um protótipo descartável em 2026-12-15, com React 19.3.1 e Vite 8.4.4, uma página e um botão "copiar e-mail":

| Medida | Resultado |
|---|---|
| Scripts em linha no HTML gerado | nenhum |
| React e o botão, comprimidos com gzip | 67 KB |
| Script da medição, comprimido com gzip | 10 KB |

São 77 KB antes do código do site. O limite de 100 KB deixa cerca de 23 KB para ele e ainda acusa quem trouxer uma biblioteca pesada. O conteúdo está no HTML e aparece antes de o JavaScript carregar. As metas de carregamento (LCP), estabilidade (CLS) e resposta (TBT) **não mudam**.

| Alternativa | Por que saiu |
|---|---|
| React só no build, e TypeScript puro no navegador | cabe em 50 KB, mas o site deixa de mostrar React em uso, que é o que a vaga pede. |
| React Router no modo framework | gera páginas estáticas, mas usa scripts em linha e pede um `nonce` para a CSP; numa página estática não há como gerar um `nonce` por visita |
| Next.js | não está no roadmap e traz um servidor de que o site não precisa |
| Astro, com ou sem React | bom para sites estáticos, mas não está no roadmap da pessoa |

O custo desta escolha é um script próprio e curto, que gera as páginas e o mapa do site. O guia do Vite descreve esse caminho e avisa que é uma API de baixo nível. Com duas páginas, a raiz e a 404, o script continua pequeno e explicável.

## Commands

A tarefa de fundação cria os comandos e os registra na seção Este projeto do `CLAUDE.md`:

```
Instalar:         npm ci
Servidor local:   npm run dev
Tipos e lint:     npm run check          (tsc --noEmit, eslint e prettier --check)
Testes:           npm test               (vitest run)
Testes de tela:   npm run test:e2e       (playwright test)
Build:            npm run build          (valida o conteúdo e gera dist/)
Metas:            npm run lhci           (Lighthouse CI, perfil de celular)
Fim da tarefa:    npm run check:tarefa   (até 90 s, como no CONSTRAINTS.md)
```

## Project Structure

```
conteudo/
  projetos/, experiencias/, habilidades/, certificacoes/   um arquivo por item, com pt e en
  site.ts                 topo, sobre mim e contato
src/
  conteudo/               esquemas Zod, leitura e regras de ligação entre itens (R-04, R-11)
  paginas/                inicio, raiz e nao-encontrada
  secoes/                 uma pasta por seção: componente, estilo e teste
  ilhas/                  partes interativas e o ponto de entrada do navegador
  idiomas/                textos de interface, pt e en
  estilos/                tokens.css gerado e base
  gerar.tsx               gera o HTML, o sitemap.xml, o robots.txt e os dados estruturados
public/
  _redirects             o build gera o _headers e o robots.txt, que dependem das variáveis
  fontes/, midia/, curriculo/
scripts/                  verificações do CONSTRAINTS.md e geração do tokens.css
tests/
  tela/                   Playwright: estados, idiomas, teclado e acessibilidade
  seguranca/, metas/      provas das linhas do CONSTRAINTS.md
  fixtures/               conteúdo falso
wrangler.jsonc
```

A pessoa edita só `conteudo/`, `public/midia/` e `public/curriculo/`. O guia de como fazer isso fica em `docs/conteudo.md`.

## Code Style

TypeScript estrito, componentes pequenos, regra de negócio em função pura fora do componente e nomes em português, como no domínio do projeto.

```tsx
// src/ilhas/CopiarEmail.tsx
import { useState } from 'react';
import type { TextosDeContato } from '../idiomas/tipos';

type Estado = 'parado' | 'copiado' | 'falhou';

export function CopiarEmail({ email, textos }: { email: string; textos: TextosDeContato }) {
  const [estado, setEstado] = useState<Estado>('parado');

  async function copiar() {
    try {
      await navigator.clipboard.writeText(email);
      setEstado('copiado');
    } catch {
      setEstado('falhou');
    }
  }

  return (
    <>
      <button type="button" onClick={copiar}>{textos.copiar}</button>
      <p role="status">{estado === 'parado' ? '' : textos[estado]}</p>
    </>
  );
}
```

- Um componente só vira ilha quando tem estado ou evento. O resto é HTML gerado no build e não vai para o JavaScript.
- Sem o atributo `style` e sem `dangerouslySetInnerHTML`: a CSP e o `CONSTRAINTS.md` proíbem estilo e HTML em linha.
- Nenhuma regra do ESLint é desativada para um caso passar.

### Princípios de código

Decisão da pessoa em 2026-12-20: valem os princípios das skills do Agent Skills, o SOLID, os padrões de projeto e os demais princípios que fazem sentido aqui. O critério de desempate é o objetivo do site: **ela precisa conseguir explicar cada escolha numa entrevista.** Um princípio aplicado sem necessidade não passa na revisão.

**Das skills do Agent Skills:**
- Teste primeiro, em fatias finas, com uma mudança por PR.
- A versão mais simples que resolve. Abstração só no terceiro uso.
- Cada escolha de framework vem da documentação oficial da versão instalada, com o link.
- O comentário explica o porquê, não o quê.
- Na revisão, o código passa pelos cinco eixos: correção, leitura, arquitetura, segurança e desempenho.

**SOLID, do jeito que cabe num site React com TypeScript:**

| Princípio | Aqui quer dizer |
|---|---|
| Responsabilidade única | Ler o conteúdo, validar, montar o texto da seção e desenhar são partes separadas. A regra de negócio fica em função pura, fora do componente. |
| Aberto e fechado | Um item, uma seção ou um idioma novo entram com um arquivo ou uma entrada num mapa, sem mexer numa cadeia de `if` ou `switch`. |
| Substituição de Liskov | Tudo o que cumpre um mesmo tipo se comporta igual. Por exemplo, toda leitura de conteúdo devolve o mesmo formato de resultado, e nenhuma lança erro onde as outras devolvem. |
| Segregação de interfaces | As props são pequenas e específicas. O componente recebe só o que usa, como os textos da própria seção, e não o dicionário inteiro. |
| Inversão de dependência | Componentes e funções dependem de tipos, não do sistema de arquivos, da área de transferência ou da rede. Os efeitos ficam nas bordas e entram por parâmetro, o que deixa o teste simples. |

**Padrões de projeto:** um padrão entra quando resolve um problema que já está no código. Ele aparece pelo nome num comentário curto e na descrição do PR. Os que combinam com este site:
- **Adaptador:** o arquivo de conteúdo vira o tipo do domínio.
- **Fachada:** uma porta única para ler o conteúdo.
- **Estratégia como mapa de funções:** por idioma ou por seção.
- **Composição de componentes:** no lugar de herança.
- **Tipo de resultado:** `ok` ou `erro` com a mensagem, no lugar de exceção na validação.

Não entram classes em hierarquia, Singleton, contêiner de injeção, nem uma biblioteca de estado global.

**Os demais princípios:**
- KISS, YAGNI e DRY pela regra do três: duplicar duas vezes é aceitável, e na terceira extrai.
- Separação de responsabilidades e imutabilidade: `readonly`, sem alterar props nem o conteúdo lido.
- Falhar cedo, com mensagem clara, no build e não no navegador.
- Nomes em português, que digam o que a coisa é.

**Como se confere:** o PR explica, em uma linha, o princípio ou o padrão por trás de cada escolha que não é óbvia. A persona `code-reviewer` recebe esta seção junto com o diff.

## Como cada parte funciona

- **Idiomas (R-02):** o build gera `/pt/` e `/en/`. A raiz traz links para os dois e um script pequeno, sem React, que leva ao idioma do navegador.
- **Redirecionamentos (R-02):** uma lista curta e fixa em `_redirects` leva outros idiomas, como `/es`, a `/pt/`. O destino nunca é montado a partir do endereço pedido.
- **Página não encontrada (R-30):** `404.html` em português na raiz e `en/404.html` em inglês. A Cloudflare serve o `404.html` mais próximo do endereço, com o código 404.
- **Conteúdo (R-04, R-11):** o build lê os arquivos, valida com Zod e confere as ligações. Um item de habilidade repetido na mesma categoria faz o build falhar, com o arquivo e o campo. O build de produção também falha se sobrar algum item marcado como exemplo.
- **Movimento (R-36 a R-38):** cada seção nasce no HTML do build, no estado parado do desenho e com todo o conteúdo. O movimento é uma ilha dessa seção, em arquivo próprio, que só carrega quando quem visita chega perto. O que a abertura carrega (menu, topo e o carregador) fica dentro dos 100 KB. Com movimento reduzido, a seção continua respondendo às escolhas, sem animar.
- **Bots:** um componente só, com tamanho e cor por propriedade, e um módulo só para os olhos. As seções usam os dois e não criam outro bot.
- **Estilo posto pelo JavaScript:** o protótipo usa `style=` no HTML, que o site proíbe. No site, as posições do movimento entram por propriedades CSS, no navegador, e a CSP não muda.
- **Sem JavaScript:** todo o conteúdo, o menu, o currículo e os links de contato funcionam. "Copiar e-mail" só aparece quando a ilha carrega.
- **Dados estruturados (R-07):** um bloco `application/ld+json`, montado pelo `gerar.tsx` com `JSON.stringify` e `<` escapado. Pelo padrão HTML, esse bloco é dado e não é executado. Ele precisa de uma exceção estreita na meta "Nada em linha", só para esse tipo. A fundação prova no navegador que a CSP não muda.
- **Currículo (R-12):** PDFs em `public/curriculo/`, um por idioma. O texto deles pode trazer um número de telefone com o DDD, o mesmo nos dois (decisão da pessoa em 2026-12-23). Uma verificação do CI lê o PDF inteiro e falha com dois números diferentes, com o telefone fora do texto da página (link, metadado, comentário, formulário) e com CPF ou e-mail fora da lista. Um PDF ou um link simbólico em `public/` fora de `curriculo/` faz o build e a verificação falharem.

## Testing Strategy

- **Unitários (Vitest):** uma fixture por regra de validação do conteúdo; ordem dos projetos; ligação das habilidades; mapa do site e dados estruturados.
- **Componentes (Vitest e Testing Library):** cada seção com conteúdo completo, parcial e vazio; cada ilha com sucesso e erro.
- **De tela (Playwright):** 360 × 640 primeiro, depois 768 × 1024 e 1280 × 720, em Chromium, Firefox e WebKit (R-33). Cobrem teclado, movimento reduzido, página sem JavaScript, idiomas, redirecionamentos e 404.
- **Acessibilidade:** axe em cada página e estado, com zero violações de WCAG 2.2 AA.
- **Segurança:** CSP e cabeçalhos iguais à lista do `CONSTRAINTS.md`; nada em linha; nenhum cookie; nenhuma requisição a terceiros fora da medição.
- Teste antes do código em toda mudança de comportamento. Cada critério `[auto]` dos requisitos vira um teste. O e-mail real nunca aparece em teste nem em log.

## Publicação e configuração

- **Duas branches:** a `main` recebe os PRs e gera só prévias, fora dos buscadores. A produção sai da branch `producao`. **Publicar é um PR da `main` para a `producao`, que pede a aprovação da pessoa.** A branch `producao` ainda não existe, e a pessoa decide a issue #41 antes da primeira publicação.
- **Variáveis:** `AMBIENTE` (`previa` ou `producao`), `SITE_URL` e `CF_ANALYTICS_TOKEN`, que é um identificador público e só existe na produção. Não há nenhum segredo no site.
- **Conta e DNS (R-15):** a pessoa configura com um roteiro escrito pela Lead. Nenhuma sessão compra nem configura conta.
- **Como voltar atrás:** reverter o PR na `producao` publica a versão anterior.

## O que se aproveita do PR #44

As verificações de segredos, de piso, de testes pulados e de cobertura, o CI e boa parte dos testes continuam valendo. Sai o que é do Astro: o pacote, a configuração, os plugins do ESLint e do Prettier, o `astro check` e o ADR 001, substituído por um ADR sobre React e Vite. A troca é feita na própria tarefa de fundação (issue #20).

## Boundaries

- **Sempre:** seguir o desenho registrado e o `CONSTRAINTS.md`; teste antes do código; começar pelo celular; rodar `check:tarefa` antes de entregar; escrever código que a Ivy consiga explicar.
- **Perguntar antes (à Lead):** dependência nova; mudança de desenho; ilha nova; qualquer script ou estilo em linha; domínio novo na CSP. Mudança no CI ou na hospedagem vai à pessoa.
- **Nunca:** telefone, e-mail pessoal ou token no repositório, em teste ou em log (a única exceção é o telefone dela no texto do `pt.pdf` e do `en.pdf` do currículo, decisão da pessoa em 2026-12-23); afirmar no site algo que a Ivy não confirmou; cookies; scripts, fontes ou mídia de terceiros fora da medição; afrouxar meta ou desativar teste para passar; publicar sem a aprovação da pessoa.

## Success Criteria

- Todos os critérios `[auto]` dos requisitos passam no CI, e os `[manual]` estão registrados nas issues.
- As telas construídas batem com o desenho registrado em 360, 768 e 1280.
- Zero violações do axe; LCP até 2,5 s, CLS até 0,1 e TBT até 200 ms no perfil de celular; JavaScript na abertura até 100 KB comprimidos, com a medição incluída.
- A CSP sem `unsafe-inline` está no ar, conferida por teste e na produção.
- A pessoa acrescentou um projeto sozinha, seguindo só o `docs/conteudo.md`.
- O site responde em `ivygabriel.com`, em `/pt/` e `/en/`.

## Out of Scope (Deferred)

- Gráfico e últimas contribuições do GitHub (R-09 e R-13): pedem uma chave secreta e republicação diária.
- Filtros de projetos: reavaliar por volta de 10 projetos.
- Tema claro e escuro: as cores já nascem como tokens semânticos, para o segundo tema entrar sem refazer o site.
- Storybook: está no roadmap da pessoa e pode entrar como estudo dela, sem travar a V1.
- Servidor próprio, formulário de contato, blog e painel de conteúdo.

## Open Questions

1. **Conteúdo real**, que só a pessoa tem: frase do topo, projetos, experiências, certificações, habilidades, "sobre mim", PDFs do currículo, foto (opcional), e-mail profissional e links do GitHub e do LinkedIn. A construção começa com conteúdo de exemplo, que nunca vai à produção.
2. ~~Identidade e telas~~: aprovadas pela pessoa em 2026-12-24. Falta desenhar o que está na issue #188.
3. ~~Princípios de código~~: definidos pela pessoa em 2026-12-20, na seção "Princípios de código", em Code Style.

## Fontes

Consultadas em 2026-12-15:

- React, geração estática: https://react.dev/reference/react-dom/static/prerenderToNodeStream e https://react.dev/reference/react-dom/static/prerender
- React, hidratação: https://react.dev/reference/react-dom/client/hydrateRoot
- Vite, pré-renderização: https://vite.dev/guide/ssr#pre-rendering-ssg
- React Router, pré-renderização e CSP: https://reactrouter.com/how-to/pre-rendering e https://reactrouter.com/how-to/security
- Cloudflare, páginas 404 e site estático: https://developers.cloudflare.com/workers/static-assets/routing/static-site-generation/
- Cloudflare, cabeçalhos e redirecionamentos: https://developers.cloudflare.com/workers/static-assets/headers/ e https://developers.cloudflare.com/workers/static-assets/redirects/
- Cloudflare, branches e prévias: https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/
- Padrão HTML, blocos de dados em `script`: https://html.spec.whatwg.org/multipage/scripting.html#prepare-the-script-element

**A confirmar na fundação, antes de qualquer outra tarefa:** se a Cloudflare aplica o `_headers` à resposta 404; se o bloco de dados estruturados convive com a CSP nos três navegadores; e se o `typescript-eslint` aceita a versão atual do TypeScript.
