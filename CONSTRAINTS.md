# Metas de qualidade

Última revisão: 2026-12-11, pela Lead, com as respostas da pessoa na mesma data e as revisões do `code-reviewer`, do `test-engineer` e do `security-auditor` no PR #17. Vale para todo código do site (`SPEC.md`). Mudar este arquivo é mudar as regras do projeto: pede a aprovação da pessoa, num PR próprio, nunca junto com a mudança que estava falhando.

**Decisões da pessoa (2026-12-11):** as quatro dimensões entram (acessibilidade, desempenho no celular, segurança e cobertura); meta que falha **bloqueia** o PR; os números de desempenho são os da spec; a verificação no fim de cada tarefa fica em até 90 s, e o resto roda no CI de cada PR.

## Como as metas entram em vigor

Ainda não há código. A primeira tarefa do plano instala as ferramentas, cria os comandos e prova cada linha da tabela "Cobrado com número" e do piso. A issue dela traz uma tabela por linha: o comando, a fixture que viola, a fixture limpa, o **controle positivo** (a prova de que o teste exercitou o que diz medir) e um erro da própria ferramenta, cada um com o resultado esperado.

- Uma linha sem prova bloqueia a integração da primeira tarefa, e nenhuma outra tarefa de código começa antes dela.
- Se a ferramenta não mede a meta como está escrita, troca-se a ferramenta ou leva-se à pessoa; a meta nunca é reescrita mais fraca.
- As provas das linhas de segurança passam pelo `security-auditor`.
- A linha "Publicado igual ao build" só se prova com a conta e a prévia publicadas, que são da pessoa: ela se prova na primeira publicação da prévia e não trava a primeira tarefa.
- O que a Cloudflare, o Astro ou o gitleaks fazem de fato (por exemplo, se o `_headers` vale para a 404 e para os redirecionamentos, e se o Workers Builds dá variáveis diferentes por branch) a primeira tarefa confirma na documentação oficial. Se a plataforma não permitir a meta como está, a decisão vai à pessoa como exceção, sem tirar o caso da conferência.
- Os valores de partida da tabela "Medido" entram num PR de regras logo depois da primeira tarefa.

## Piso (sempre cobrado)

- Nada silencia uma verificação, nem por comentário nem por configuração:
  - comentários: `@ts-ignore`, `@ts-nocheck`, `eslint-disable`, `istanbul ignore`, `v8 ignore`, `gitleaks:allow`; `@ts-expect-error` só com o motivo e o número da issue;
  - configuração: `strict: false` no `tsconfig`, entrada nova em `.gitleaksignore`, na lista permitida do `.gitleaks.toml` ou em `osv-scanner.toml`, `disableRules()` ou `exclude()` do axe, asserção desligada no Lighthouse CI, `exclude` novo na cobertura, `retries` acima de 0 no Playwright do CI.
- Nenhum `any` explícito e nenhum `catch` vazio.
- Nenhum esboço no lugar da implementação: `throw new Error("Not implemented")`, `TODO` no lugar do código.
- Nenhum teste pulado ou isolado (`.skip`, `.only`, `.todo`, `skipIf`, `test.fail`, `test.fixme`); a diferença entre celular e desktop se resolve com os projetos do Playwright, não com `skip`. Apagar um teste pede o motivo no commit e a concordância da Lead; **apagar ou enfraquecer um teste ligado a uma linha de segurança é mudança de regra** e pede a aprovação da pessoa.
- Nenhum segredo, número de WhatsApp real, e-mail pessoal ou token no repositório, nos testes ou nos logs. Os testes usam as fixtures falsas de `tests/fixtures/`.
- Nenhuma dependência nova sem a Lead; o `package-lock.json` é obrigatório, e o CI instala com `npm ci`.
- Este arquivo não se afrouxa para uma mudança passar.

**Conferido por:** ESLint (`@typescript-eslint/ban-ts-comment` com descrição obrigatória, `no-explicit-any`, `no-empty`, `reportUnusedDisableDirectives` e as regras de teste pulado ou isolado do Vitest e do Playwright), `forbidOnly` e `retries: 0` no Playwright do CI, uma busca por `istanbul ignore` e `v8 ignore`, e a revisão da Lead e do `code-reviewer` no diff contra a base. O lint e o Prettier ficam restritos ao código do site: `processo/` fica de fora.

**Arquivos que sustentam as metas:** `public/_headers` e o que o gera por ambiente, `public/_redirects`, `wrangler.jsonc`, os scripts do `package.json`, `.github/workflows/**`, a configuração das ferramentas (ESLint e os seus `ignores`, Prettier e o `.prettierignore`, `tsconfig`, Vitest, Playwright com `testIgnore` e `grep`, Lighthouse CI, `.gitleaks.toml`, `osv-scanner.toml`), os scripts de `scripts/` que dão o veredito e os testes das linhas de segurança. Mudar um deles para uma meta passar vale como mudar este arquivo, assim como `continue-on-error` ou `|| true` num passo de verificação. O PR de política que a spec já prevê põe todos esses caminhos na área "regras" de `processo/aprovacoes.json`, que pede a aprovação da pessoa.

## Cobrado com número

Toda linha bloqueia o PR quando falha (decisão da pessoa).

- **Fim da tarefa** é o `npm run check:tarefa`, que a Builder roda antes de entregar, em até 90 s: `astro check`, `eslint --cache`, `prettier --check`, `gitleaks dir` (sem `node_modules`, `dist`, `.astro`, `coverage`, `test-results`, `playwright-report` e `.lighthouseci`), uma execução do `vitest run --coverage` com o script de cobertura do diff, e `astro build`. A primeira tarefa registra o tempo medido. Se passar de 90 s, os passos rodam em paralelo; tirar um passo do fim da tarefa e deixá-lo só no CI pede a pessoa.
- **CI** é o job "Testes, tipos e build" de todo PR, que roda o fim da tarefa e as linhas marcadas com CI.
- **Servidor dos testes de tela e do Lighthouse:** `dist/` servido por `wrangler dev`, que aplica `_headers` e `_redirects` como na hospedagem (a primeira tarefa confirma na documentação). URLs: `/pt/`, `/en/`, `/pt/privacidade/` e `/en/privacidade/`. Os testes de tela falham em qualquer evento `securitypolicyviolation` e em qualquer erro no console.
- **Ambiente explícito:** a variável `AMBIENTE` (`previa` ou `producao`) decide o `noindex` e os domínios da medição na CSP. O build falha se `AMBIENTE=producao` vier sem `CF_ANALYTICS_TOKEN`, ou se `AMBIENTE=previa` vier com ele.

**Builds que o CI gera e o que roda em cada um:**

| Build | Variáveis | Roda nele |
|---|---|---|
| Prévia com número | `AMBIENTE=previa`, `WHATSAPP_NUMERO` da fixture | testes de tela, axe, "Conversa não vaza", "Contato fora do texto", Lighthouse |
| Prévia sem número | `AMBIENTE=previa`, sem `WHATSAPP_NUMERO` | testes de tela do estado "resumo só com e-mail" |
| Produção | `AMBIENTE=producao`, `CF_ANALYTICS_TOKEN` e `WHATSAPP_NUMERO` falsos | comparação do `_headers` de produção, "Nada em linha", e um Lighthouse com o script da medição contando nos 50 KB |

### Código e testes

| Meta | Número | Por quê | Conferido por | Roda em |
|---|---|---|---|---|
| Tipos | zero erros | TypeScript estrito é a primeira defesa contra erro bobo | `astro check`, com o `tsconfig` estendendo `astro/tsconfigs/strict` | fim da tarefa, CI |
| Lint e formato | zero erros | um estilo só, sem discussão em PR | `eslint .` e `prettier --check .`, só no código do site | fim da tarefa, CI |
| Testes unitários | todos passam | os critérios `[auto]` dos requisitos viram testes | `vitest run --coverage` | fim da tarefa, CI |
| Cobertura | pelo menos 80% das linhas novas mensuráveis de cada PR | alto o bastante para exigir teste, baixo o bastante para aceitar uma linha de configuração | `scripts/cobertura-do-diff.mjs`, que cruza o lcov com o `git diff` da base. Contam os `src/**/*.ts`. A lógica mora nos `.ts`: o frontmatter de um `.astro` só importa e compõe, e o `<script>` de um `.astro` só importa um módulo (conferido por busca no CI). **Falha** se a base ou o lcov faltarem, ou se um arquivo do diff com linha executável faltar no lcov; arquivo só de tipos conta como zero linhas; passa com o motivo escrito quando o PR não tem linha mensurável nova | fim da tarefa, CI |
| Testes de tela | todos passam, nos projetos celular (360 × 640) e desktop (1280 × 720) | mobile-first (decisão 22) | `playwright test`, com `retries: 0` no CI | CI |

### Acessibilidade e desempenho

| Meta | Número | Por quê | Conferido por | Roda em |
|---|---|---|---|---|
| Acessibilidade | zero violações do axe, de qualquer gravidade, nas tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` e `wcag22aa` | o site é para clientes não técnicos, no celular; está nos requisitos | `@axe-core/playwright` em cada URL, com o menu aberto, nos 9 estados da conversa e nos estados registrados em `processo/telas/` (faixa pausada, sem projetos, projeto sem demonstração, sem JavaScript, e-mail copiado, erro ao copiar), nos dois tamanhos e nos dois idiomas, com movimento reduzido. Antes de cada análise, o teste afirma que a página ou o estado está na tela | CI |
| Carregamento | LCP até 2,5 s | limite de "bom" das Core Web Vitals | Lighthouse CI, perfil de celular, `throttlingMethod: simulate`, `numberOfRuns: 3`, asserções com `aggregationMethod: median-run` | CI |
| Estabilidade | CLS até 0,1 | limite de "bom" das Core Web Vitals | Lighthouse CI, como acima | CI |
| Resposta | TBT até 200 ms no laboratório | a pessoa escolheu INP até 200 ms; o INP só se mede com visitas reais, então o TBT é a meta de laboratório, e o INP real fica na tabela "Medido" | Lighthouse CI, como acima | CI |
| JavaScript na abertura | até 50 KB comprimidos na página inicial, somando os scripts que carregam na abertura | o site é HTML com ilhas de interação; acima disso, alguém trouxe um framework | Lighthouse CI (orçamento de recursos), com a compressão do servidor conferida pela primeira tarefa | CI |

### Segurança

| Meta | Número | Por quê | Conferido por | Roda em |
|---|---|---|---|---|
| Segredos | zero achados, inclusive em commits já desfeitos dentro do PR | o repositório é público, e o histórico não se apaga | `gitleaks dir` no fim da tarefa e `gitleaks git --log-opts="origin/main..HEAD"` no CI (checkout com `fetch-depth: 0`; intervalo vazio ou base ausente **falha**), com o `.gitleaks.toml` do projeto: regras próprias para telefone (formato brasileiro e E.164), `wa.me/` com dígitos e e-mail fora da lista permitida (domínio das fixtures e o e-mail profissional). Exceção só para `tests/fixtures/`, que usa só valores reservados (domínio `.test` ou `example.com` e um prefixo de telefone fixo), conferidos por regra. O caso limpo da prova é o repositório inteiro | fim da tarefa, CI |
| Dependências | nenhuma vulnerabilidade com CVSS 7 ou mais, nas dependências de produção e de desenvolvimento; entrada sem nota conta como alta | abaixo disso é, quase sempre, ruído | `osv-scanner scan source -r . --format json`, filtrado por `scripts/vulnerabilidades.mjs`, que usa a gravidade do JSON e separa "achou" de erro da ferramenta (este também falha). Uma vulnerabilidade nova que bloqueia todos os PRs vira issue da Lead no mesmo dia: atualizar a dependência, ou levar a exceção à pessoa | CI |
| CSP e cabeçalhos | o `dist/_headers` dos dois builds (prévia, sem `CF_ANALYTICS_TOKEN`; produção, com ele) é igual, por comparação exata, à lista abaixo | os cabeçalhos pedidos em `processo/requisitos.md` (R-15 e "Para a spec e o CONSTRAINTS.md") e na revisão de segurança do PR #17 | teste que gera os dois builds e compara o `_headers` de cada um | CI |
| Nada em linha | nenhum `<script>` nem `style=`/`<style>` em linha, nenhum atributo `on*=` e nenhuma URL `javascript:` no HTML do `dist/`; nenhum ativo embutido como `data:` | é o que deixa a CSP sem `unsafe-inline` | teste sobre o `dist/`. A prova da primeira tarefa inclui um `<script>` processado (a forma como a conversa vai carregar) e um script pequeno, com `build.inlineStylesheets: 'never'` e `vite.build.assetsInlineLimit: 0`; se o Astro não gerar a saída sem nada em linha, a decisão volta à pessoa antes da construção | CI |
| Conversa não vaza | com a conversa completa e o envio clicado: zero requisições com os textos sentinela das respostas, nas codificações literal, de URL (`%20` e `+`), base64 e escape de JSON, sem diferença de caixa; zero cookie, `localStorage` ou `sessionStorage`; nada das respostas na URL nem no título. A única exceção é a navegação de envio para o `wa.me` ou o `mailto:`, que o teste intercepta e não deixa sair | R-06 e R-10 | teste de tela com textos sentinela que incluem `&`, `?`, `#`, `&cc=` e quebras de linha; controle positivo: lido com `new URL`, o link de envio traz a sentinela inteira só em `text` (ou `body`), e nenhum outro parâmetro aparece | CI |
| Texto como texto | nenhum `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `document.writeln`, `DOMParser.parseFromString`, `createContextualFragment`, `setHTMLUnsafe`, `srcdoc`, `new Function`, `eval` ou eval implícito, nem `set:html` | o texto do cliente aparece sempre literal (R-06) | ESLint (`no-restricted-properties`, `no-restricted-syntax` e `no-implied-eval`) e uma busca por `set:html` nos `.astro` | fim da tarefa, CI |
| Redirecionamentos fixos | todo destino do `dist/_redirects` começa com `/` seguido de um caractere que não é `/` nem `\`, e não tem marcador (`:splat`, `:nome`); `//evil.com`, `/\evil.com` e `/x//evil.com` não saem do site | R-02: o destino nunca é montado a partir do endereço pedido | teste sobre o `dist/_redirects` e teste de tela com as três variantes | CI |
| Contato fora do texto | o número de WhatsApp da fixture nunca aparece em texto visível, `aria-label`, `title` ou `alt` | decisão da pessoa (R-06) | teste de tela com o build feito com o número da fixture; controle positivo: o número está no `href` do `wa.me`; depois, a busca em vários formatos | CI |
| Publicado igual ao build | as respostas publicadas trazem os cabeçalhos do `_headers` do build correspondente em `/`, `/pt/`, `/en/`, numa rota 404 e num redirecionamento, e o HTML servido é igual ao do `dist/` | a Cloudflare pode injetar script ou reescrever e-mail na borda do domínio; a ofuscação de e-mail, o Rocket Loader e a injeção automática da medição ficam desligados (roteiro do R-15) | `scripts/conferir-publicacao.mjs`, contra a prévia antes do PR para a `producao` e contra o domínio logo depois de publicar; a saída vai no PR para a `producao`. Se falhar na produção, a Lead abre na hora o PR que reverte a `producao` e leva à pessoa | prévia e produção |

**Cabeçalhos exigidos** (o domínio da medição entra só no build de produção; a primeira tarefa confirma os dois endereços na documentação da Cloudflare, sem curinga):

```
Content-Security-Policy: default-src 'none'; script-src 'self' [produção: https://static.cloudflareinsights.com]; connect-src 'self' [produção: https://cloudflareinsights.com]; style-src 'self'; img-src 'self'; font-src 'self'; media-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), clipboard-write=(self)
Cross-Origin-Opener-Policy: same-origin
X-Frame-Options: DENY
X-Robots-Tag: noindex   (só nas prévias)
```

Nenhuma diretiva de script aceita `*`, `https:`, `data:`, `blob:`, `'unsafe-inline'` ou `'unsafe-eval'`. Os links para o `wa.me` com `target="_blank"` levam `rel="noopener"`. Com `form-action 'none'`, a página sem JavaScript usa links, nunca `<form>`. O script da medição não tem versão fixa, então não leva SRI: é um risco aceito, limitado ao endereço exato e à produção.

Três verificações não dependem dos testes escritos pelo próprio projeto: o axe (regras da WCAG), o Lighthouse (navegador real) e o osv-scanner (base pública de vulnerabilidades).

O HSTS fica fora desta tabela até a pessoa confirmar que o HTTPS do domínio está estável (R-15). Quando entrar, vira uma linha nova, num PR próprio; a Lead abre uma issue para isso na primeira publicação.

## Medido, ainda não cobrado

Os valores de partida entram num PR de regras logo depois da primeira tarefa. A partir daí, não podem piorar mais que 0,5 ponto percentual (ou 0,5% do valor, nas medidas em bytes) sem explicação no PR, conferido pela Lead na revisão.

| Métrica | Hoje | Direção |
|---|---|---|
| Cobertura do projeto (`src/**/*.ts`) | a medir | não cai |
| JavaScript total do `dist/`, comprimido (inclui a conversa e o que carrega depois) | a medir | não cresce sem motivo no PR |
| Peso da página inicial, sem o vídeo | a medir, com o conteúdo de exemplo | não cresce sem motivo no PR |
| INP de visitas reais, no painel de Core Web Vitals do Cloudflare Web Analytics | a medir depois da publicação | até 200 ms (decisão da pessoa) |

## Exceções

Toda exceção tem dono, motivo e prazo de até 90 dias, e entra com a aprovação da pessoa (é mudança neste arquivo).

| ID | Regra | Caminho | Motivo | Dono | Vence |
|---|---|---|---|---|---|
| (nenhuma) | | | | | |
