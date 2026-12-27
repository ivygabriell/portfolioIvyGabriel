# Metas de qualidade

Última revisão: 2026-12-15, pela Lead, para a spec do portfólio em React (`SPEC.md`, PR #46), com as revisões do `code-reviewer`, do `test-engineer` e do `security-auditor` no PR #47. A primeira versão é de 2026-12-11 (PR #17). Vale para todo código do site. Mudar este arquivo é mudar as regras do projeto: pede a aprovação da pessoa, num PR próprio, nunca junto com a mudança que estava falhando.

**Decisões da pessoa (2026-12-11):** as quatro dimensões entram (acessibilidade, desempenho no celular, segurança e cobertura); meta que falha **bloqueia** o PR; os números de desempenho são os da spec; a verificação no fim de cada tarefa fica em até 90 s, e o resto roda no CI de cada PR.

**Decisão da pessoa (2026-12-15):** o JavaScript na abertura passa de 50 KB para 100 KB comprimidos, porque o site usa React também no navegador. As outras metas de desempenho não mudam.

**Decisão da pessoa (2026-12-23):** o currículo em PDF é publicado com o telefone dela (issue #166). A exceção vale só no texto das páginas de `public/curriculo/pt.pdf` e `en.pdf`, com um número só, o mesmo nos dois. Ela decidiu depois de avisada de que o repositório é público, que o histórico não se apaga e que robôs copiam esse dado.

## Como as metas entram em vigor

Ainda não há código. A primeira tarefa do plano instala as ferramentas, cria os comandos e prova cada linha da tabela "Cobrado com número" e do piso. A issue dela traz uma tabela por linha: o comando, a fixture que viola, a fixture limpa, o **controle positivo** (a prova de que o teste exercitou o que diz medir) e um erro da própria ferramenta, cada um com o resultado esperado.

- Uma linha sem prova bloqueia a integração da primeira tarefa, e nenhuma outra tarefa de código começa antes dela.
- Se a ferramenta não mede a meta como está escrita, troca-se a ferramenta ou leva-se à pessoa; a meta nunca é reescrita mais fraca.
- As provas das linhas de segurança passam pelo `security-auditor`.
- A linha "Publicado igual ao build" só se prova com a conta e a prévia publicadas, que são da pessoa: ela se prova na primeira publicação da prévia e não trava a primeira tarefa.
- O que a Cloudflare, o Vite, o React ou o gitleaks fazem de fato (por exemplo, se o `_headers` vale para a 404 e para os redirecionamentos, se o Workers Builds dá variáveis diferentes por branch e se os plugins do ESLint aceitam a versão escolhida) a primeira tarefa confirma na documentação oficial. Se a plataforma não permitir a meta como está, a decisão vai à pessoa como exceção, sem tirar o caso da conferência.
- Os valores de partida da tabela "Medido" entram num PR de regras logo depois da primeira tarefa.

## Piso (sempre cobrado)

- Nada silencia uma verificação, nem por comentário nem por configuração:
  - comentários: `@ts-ignore`, `@ts-nocheck`, `eslint-disable`, `istanbul ignore`, `v8 ignore`, `gitleaks:allow`; `@ts-expect-error` só com o motivo e o número da issue;
  - configuração: `strict: false` no `tsconfig`, entrada nova em `.gitleaksignore`, na lista permitida do `.gitleaks.toml` ou em `osv-scanner.toml`, `disableRules()` ou `exclude()` do axe, asserção desligada no Lighthouse CI, `exclude` novo na cobertura, `retries` acima de 0 no Playwright do CI.
- Nenhum `any` explícito e nenhum `catch` vazio.
- Nenhum esboço no lugar da implementação: `throw new Error("Not implemented")`, `TODO` no lugar do código.
- Nenhum teste pulado ou isolado (`.skip`, `.only`, `.todo`, `skipIf`, `test.fail`, `test.fixme`); a diferença entre tamanhos de tela e navegadores se resolve com os projetos do Playwright e no preparo do teste, não com `skip`. Apagar um teste pede o motivo no commit e a concordância da Lead; **apagar ou enfraquecer um teste ligado a uma linha de segurança é mudança de regra** e pede a aprovação da pessoa.
- Nenhum segredo, telefone real, e-mail pessoal ou token no repositório, nos testes, nos logs ou nos PDFs do currículo, menos o telefone da pessoa no texto do `pt.pdf` e do `en.pdf` (decisão da pessoa em 2026-12-23; a linha "Sem telefone nem dado pessoal" diz o limite). Os testes usam as fixtures falsas de `tests/fixtures/`.
- Nenhuma dependência nova sem a Lead; o `package-lock.json` é obrigatório, e o CI instala com `npm ci`.
- Este arquivo não se afrouxa para uma mudança passar.

**Conferido por:** ESLint (`@typescript-eslint/ban-ts-comment` com descrição obrigatória, `no-explicit-any`, `no-empty`, `reportUnusedDisableDirectives` e as regras de teste pulado ou isolado do Vitest e do Playwright), `forbidOnly` e `retries: 0` no Playwright do CI, uma busca por `istanbul ignore` e `v8 ignore`, e a revisão da Lead e do `code-reviewer` no diff contra a base. O lint e o Prettier ficam restritos ao código do site: `processo/` e a política em `.github/scripts/` ficam de fora.

**Arquivos que sustentam as metas:** `public/_headers` e o que o gera por ambiente, `public/_redirects`, `wrangler.jsonc`, os scripts do `package.json`, `.github/workflows/**`, a configuração das ferramentas (ESLint e os seus `ignores`, Prettier e o `.prettierignore`, `tsconfig`, Vite, Vitest, Playwright com `testIgnore` e `grep`, Lighthouse CI, `.gitleaks.toml`, `osv-scanner.toml`), os scripts de `scripts/` que dão o veredito e os testes das linhas de segurança. Mudar um deles para uma meta passar vale como mudar este arquivo, assim como `continue-on-error` ou `|| true` num passo de verificação. Esses caminhos estão na área "regras" de `processo/aprovacoes.json`, que pede a aprovação da pessoa (PR #40), com a guarda e o relator dos testes de tela, as provas das metas (`tests/metas/**` e `tests/tela/acessibilidade.spec.ts`) e as fixtures desde a T05 (#56). Os que faltam estão nas issues #107 e #108.

## Cobrado com número

Toda linha bloqueia o PR quando falha (decisão da pessoa).

- **Fim da tarefa** é o `npm run check:tarefa`, que a Builder roda antes de entregar, em até 90 s: `tsc --noEmit`, `eslint --cache`, `prettier --check`, `gitleaks dir` (sem `node_modules`, `dist`, `dist-ssr`, `coverage`, `test-results`, `playwright-report` e `.lighthouseci`), uma execução do `vitest run --coverage` com o script de cobertura do diff, `npm run build` e `scripts/dados-pessoais.mjs`. A primeira tarefa registra o tempo medido. Se passar de 90 s, os passos rodam em paralelo; tirar um passo do fim da tarefa e deixá-lo só no CI pede a pessoa.
- **CI** é o check "Testes, tipos e build" de todo PR, que roda o fim da tarefa e as linhas marcadas com CI. Desde a issue #141, é o job final do `ci.yml`: as verificações e os builds rodam num job, os testes de tela num job por projeto do Playwright (nove, desde a issue #226), sobre os `dist/` que as verificações aprovaram, e o job final só passa se todos terminaram com sucesso (falho, cancelado ou pulado reprova).
- **Servidor dos testes de tela e do Lighthouse:** `dist/` servido por `wrangler dev`, que aplica `_headers` e `_redirects` como na hospedagem (a primeira tarefa confirma na documentação). URLs dos testes de tela e do axe: `/`, `/pt/`, `/en/` e uma página não encontrada em cada idioma. O Lighthouse mede `/pt/` e `/en/`, e cada uma cumpre todas as metas. Os testes de tela falham em qualquer evento `securitypolicyviolation` e em qualquer erro no console; a única exceção é o aviso do navegador sobre o código 404 da própria página não encontrada, e o teste afirma esse código.
- **Ambiente explícito:** a variável `AMBIENTE` (`previa` ou `producao`) decide o `noindex` e os domínios da medição na CSP. O build falha se `AMBIENTE=producao` vier sem `CF_ANALYTICS_TOKEN`, ou se `AMBIENTE=previa` vier com ele. O build de produção também falha se sobrar conteúdo marcado como exemplo.

**Builds que o CI gera e o que roda em cada um:**

| Build | Variáveis | Roda nele |
|---|---|---|
| Prévia com o conteúdo do repositório | `AMBIENTE=previa` | "Nada em linha", "Sem telefone nem dado pessoal" |
| Prévia com as fixtures | `AMBIENTE=previa` | testes de tela, axe, "Sem rastro de quem visita", Lighthouse |
| Produção, com as fixtures | `AMBIENTE=producao`, `CF_ANALYTICS_TOKEN` falso | comparação do `_headers` de produção, "Nada em linha", "Sem telefone nem dado pessoal", "Sem rastro de quem visita", a página funcionando com o script da medição bloqueado, e um Lighthouse com esse script contando nos 100 KB |

### Código e testes

| Meta | Número | Por quê | Conferido por | Roda em |
|---|---|---|---|---|
| Tipos | zero erros | TypeScript estrito é a primeira defesa contra erro bobo | `tsc --noEmit`, com `strict: true` e `noUncheckedIndexedAccess: true` num `tsconfig` único, sem `references` (com elas, o comando passa sem conferir nada). Controle positivo: um erro de tipo em `src/`, `conteudo/`, `scripts/` e `tests/` é acusado | fim da tarefa, CI |
| Lint e formato | zero erros | um estilo só, sem discussão em PR | `eslint .`, com as regras de hooks (`eslint-plugin-react-hooks`) e de acessibilidade (`eslint-plugin-jsx-a11y`), e `prettier --check .`, só no código do site | fim da tarefa, CI |
| Testes unitários | todos passam | os critérios `[auto]` dos requisitos viram testes | `vitest run --coverage` | fim da tarefa, CI |
| Cobertura | pelo menos 80% das linhas novas mensuráveis de cada PR | alto o bastante para exigir teste, baixo o bastante para aceitar uma linha de configuração | `scripts/cobertura-do-diff.mjs`, que cruza o lcov com o `git diff` da base. Contam os `src/**/*.{ts,tsx}`, inclusive os componentes, menos `*.test.{ts,tsx}` e `*.d.ts`. **Falha** se a base ou o lcov faltarem, ou se um arquivo do diff com linha executável faltar no lcov; arquivo só de tipos conta como zero linhas; passa com o motivo escrito quando o PR não tem linha mensurável nova | fim da tarefa, CI |
| Testes de tela | todos passam, em celular (360 × 640), tablet (768 × 1024) e desktop (1280 × 720), nos motores Chromium, Firefox e WebKit | mobile-first, e recrutadores usam navegadores diferentes (R-33) | `playwright test`, com `retries: 0` no CI e nove projetos (três tamanhos em três motores); **falha** se algum projeto rodar zero testes | CI |

### Acessibilidade e desempenho

| Meta | Número | Por quê | Conferido por | Roda em |
|---|---|---|---|---|
| Acessibilidade | zero violações do axe, de qualquer gravidade, nas tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` e `wcag22aa` | está nos requisitos, e mostra cuidado a quem avalia o código | `@axe-core/playwright` em cada URL, com o menu aberto e nos estados registrados em `processo/telas/` e nos requisitos (sem projetos, projeto sem demonstração, todas as certificações, sem JavaScript, e-mail copiado, erro ao copiar), nos três tamanhos e nos dois idiomas, no Chromium, com movimento reduzido. Em `/` e no estado sem JavaScript, o axe roda com os scripts do site bloqueados na rede, porque ele não roda com o JavaScript desligado. Antes de cada análise, o teste afirma que a página ou o estado está na tela | CI |
| Carregamento | LCP até 2,5 s | limite de "bom" das Core Web Vitals | Lighthouse CI, perfil de celular, `throttlingMethod: simulate`, `numberOfRuns: 3`, asserções com `aggregationMethod: median-run` | CI |
| Estabilidade | CLS até 0,1 | limite de "bom" das Core Web Vitals | Lighthouse CI, como acima | CI |
| Resposta | TBT até 200 ms no laboratório | a pessoa escolheu INP até 200 ms; o INP só se mede com visitas reais, então o TBT é a meta de laboratório, e o INP real fica na tabela "Medido" | Lighthouse CI, como acima | CI |
| JavaScript na abertura | até 100 KB (102.400 bytes) comprimidos em `/pt/` e em `/en/`, somando os scripts que carregam na abertura, inclusive o da medição | React e a medição somam cerca de 77 KB (protótipo de 2026-12-15); sobram uns 23 KB para o site, e uma biblioteca pesada estoura o limite | Lighthouse CI (orçamento de recursos), com a compressão do servidor conferida pela primeira tarefa. No build de produção, **falha** se o relatório não trouxer o script da medição com código 200 e tamanho acima de zero | CI |

### Segurança

| Meta | Número | Por quê | Conferido por | Roda em |
|---|---|---|---|---|
| Segredos | zero achados, inclusive em commits já desfeitos dentro do PR | o repositório é público, e o histórico não se apaga | `gitleaks dir` no fim da tarefa e `gitleaks git --log-opts="origin/main..HEAD"` no CI (checkout com `fetch-depth: 0`; intervalo vazio ou base ausente **falha**), com o `.gitleaks.toml` do projeto: regras próprias para telefone (formato brasileiro e E.164), `wa.me/` com dígitos e e-mail fora da lista permitida (domínio das fixtures e o e-mail profissional). Exceção só para `tests/fixtures/`, que usa só valores reservados (domínio `.test` ou `example.com` e um prefixo de telefone fixo), conferidos por regra. No histórico, só em `public/curriculo/pt.pdf` e `en.pdf`, a regra `telefone-br` não lê duas medidas da fonte do PDF, que em algumas fontes têm a forma de um telefone: os quatro números da caixa (`/FontBBox [...]`, 2026-12-23) e as larguras das letras (a lista logo depois de `/W` ou `/Widths`, só com números de até quatro dígitos inteiros, 2026-12-24; issue #166). Ela lê o resto da linha, e as outras regras leem tudo. Nenhuma das duas aceita um telefone: quem garante o número único é o `scripts/dados-pessoais.mjs`, que lê o texto, os links e os metadados do PDF e não muda com elas. O caso limpo da prova é o repositório inteiro | fim da tarefa, CI |
| Dependências | nenhuma vulnerabilidade com CVSS 7 ou mais, nas dependências de produção e de desenvolvimento; entrada sem nota conta como alta | abaixo disso é, quase sempre, ruído | `osv-scanner scan source -r . --format json`, filtrado por `scripts/vulnerabilidades.mjs`, que usa a gravidade do JSON e separa "achou" de erro da ferramenta (este também falha). Uma vulnerabilidade nova que bloqueia todos os PRs vira issue da Lead no mesmo dia: atualizar a dependência, ou levar a exceção à pessoa | CI |
| CSP e cabeçalhos | o `dist/_headers` dos dois builds (prévia, sem `CF_ANALYTICS_TOKEN`; produção, com ele) é igual, por comparação exata, à lista abaixo | os cabeçalhos pedidos em `processo/requisitos.md` (R-15 e "Para a spec e o CONSTRAINTS.md") e na revisão de segurança do PR #17 | teste que gera os dois builds e compara o `_headers` de cada um | CI |
| Nada em linha | nenhum `<script>` nem `style=`/`<style>` em linha, nenhum atributo `on*=` e nenhuma URL `javascript:` no HTML do `dist/`; nenhum ativo embutido como `data:`. **Uma exceção:** no máximo um `<script type="application/ld+json">` por página, com JSON válido e sem nenhum `<` no conteúdo | é o que deixa a CSP sem `unsafe-inline`. O bloco de dados estruturados (R-07) é dado, e o navegador não o executa | teste sobre o `dist/`, com `build.assetsInlineLimit: 0` no Vite. A prova da primeira tarefa inclui uma ilha de React hidratada, um script em linha comum (que falha), um `ld+json` com `<` ou `</script>` no conteúdo (que falha) e a página aberta nos três motores sem nenhuma violação da CSP. Se não passar, a decisão volta à pessoa antes da construção | CI |
| Sem rastro de quem visita | zero cookie, `localStorage`, `sessionStorage` e IndexedDB; zero requisição a outro domínio na prévia e, na produção, só aos dois endereços da medição | o site não coleta dados, e por isso não tem aviso de privacidade (R-06 e R-10) | teste de tela em `tests/seguranca/`, em cada URL e nos dois builds, que percorre a página inteira, usa cada ilha (só conta depois de o efeito aparecer na tela) e troca de idioma. Na produção, o teste afirma que o script da medição carregou e tentou o envio, que é interceptado e não sai do CI. Controle positivo: um cookie e uma requisição externa postos de propósito são acusados | CI |
| Texto como texto | nenhum `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `document.writeln`, `DOMParser.parseFromString`, `createContextualFragment`, `setHTMLUnsafe`, `srcDoc` ou `srcdoc` (atributo JSX, chave de objeto ou propriedade), `new Function`, `eval` ou eval implícito. Todo link do conteúdo começa com `https://`, e o `mailto:` é montado só do e-mail validado | o conteúdo aparece sempre literal, e o React só protege quando ninguém o contorna | ESLint (`no-restricted-properties`, `no-restricted-syntax` e `no-implied-eval`) e a validação do conteúdo no build | fim da tarefa, CI |
| Redirecionamentos fixos | todo destino do `dist/_redirects` começa com `/` seguido de um caractere que não é `/` nem `\`, e não tem marcador (`:splat`, `:nome`); `//evil.com`, `/\evil.com` e `/x//evil.com` não saem do site | R-02: o destino nunca é montado a partir do endereço pedido | teste sobre o `dist/_redirects` e teste de tela com as três variantes, em `tests/seguranca/` | CI |
| Sem telefone nem dado pessoal | nenhum telefone (formato brasileiro ou E.164), CPF, `tel:`, `wa.me` ou e-mail fora da lista permitida no HTML do `dist/` nem no texto, nos links e nos metadados dos PDFs de `public/curriculo/`. **Uma exceção** (decisão da pessoa em 2026-12-23): um número de celular com o DDD, escrito como `(DD) 9NNNN-NNNN`, `DD 9NNNN-NNNN`, `+55 (DD) 9NNNN-NNNN` ou `+55 DD 9NNNN-NNNN`, só no texto das páginas de `public/curriculo/pt.pdf` e `en.pdf` e da cópia igual deles no `dist/`, o mesmo número nos dois. O número não pode ter outro dígito encostado, nem separado só por espaço, ponto, vírgula, hífen ou barra. Nenhum PDF nem link simbólico em `public/` fora de `curriculo/`; nenhuma imagem de `public/midia/` com localização no EXIF | decisão da pessoa (R-06 e R-12, com a exceção de 2026-12-23): os arquivos ficam públicos, e o histórico do Git não se apaga | `scripts/dados-pessoais.mjs`, com os formatos do `.gitleaks.toml` e com traços e espaços normalizados. **Falha** se um PDF citado no conteúdo faltar, não puder ser lido ou não trouxer o nome da Ivy no texto. No CI, cobre também os PDFs e as imagens de cada commit do PR, inclusive os já apagados. A exceção é pelo lugar, pela forma e pela contagem: o número não está escrito em nenhuma regra, e a saída não o mostra. Ele sai do texto antes das regras de telefone, e as outras (CPF, e-mail, link) leem o texto inteiro. No histórico, a contagem soma todas as versões dos dois PDFs no PR e as que já estão na `main`: trocar o número depois falha, e é decisão da pessoa. Controle positivo: telefone, CPF, e-mail e EXIF falsos são acusados, e também dois telefones diferentes no currículo, o telefone fora do texto da página e cada dado que as regras acusam, posto ao lado do número aceito; controle limpo: períodos, links de certificado e datas do PDF não são. Endereço e texto dentro de imagem, que a ferramenta não vê, a pessoa confere antes do envio | fim da tarefa (antes do primeiro push), CI |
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

Nenhuma diretiva de script aceita `*`, `https:`, `data:`, `blob:`, `'unsafe-inline'` ou `'unsafe-eval'`. Links externos com `target="_blank"` levam `rel="noopener"`. Com `form-action 'none'`, a página sem JavaScript usa links, nunca `<form>`. O script da medição não tem versão fixa, então não leva SRI: é um risco aceito, limitado ao endereço exato e à produção.

Três verificações não dependem dos testes escritos pelo próprio projeto: o axe (regras da WCAG), o Lighthouse (navegador real) e o osv-scanner (base pública de vulnerabilidades).

O HSTS fica fora desta tabela até a pessoa confirmar que o HTTPS do domínio está estável (R-15). Quando entrar, vira uma linha nova, num PR próprio; a Lead abre uma issue para isso na primeira publicação.

## Medido, ainda não cobrado

Os valores de partida entraram na T05 (#56), em 2026-12-20. A partir daí, não podem piorar mais que 0,5 ponto percentual (ou 0,5% do valor, nas medidas em bytes) sem explicação no PR, conferido pela Lead na revisão.

| Métrica | Hoje | Direção |
|---|---|---|
| Cobertura do projeto (`src/**/*.{ts,tsx}`) | 100% das linhas (29 de 29), somando `LF` e `LH` dos arquivos de `src/` no `coverage/lcov.info` do `npx vitest run --coverage`, que só grava o arquivo com a suíte inteira verde; ramos 87,5% (7 de 8) e funções 91,67% (11 de 12), que também não caem; no commit 91a2bf1, em 2026-12-20 (página de prova da T02) | não cai |
| JavaScript total do `dist/`, comprimido (inclui o que carrega depois) | 67.271 bytes (um arquivo, `assets/ilhas-*.js`, com 218.373 bytes sem compressão), no build `AMBIENTE=previa` do commit 91a2bf1, em 2026-12-20. Medida: a soma, sobre cada `.js` de `dist/assets/`, do tamanho que `gzip -9 -n -c <arquivo>` escreve, com o gzip do macOS (outra implementação dá alguns bytes a mais ou a menos) | não cresce sem motivo no PR |
| Peso da página inicial | 67.714 bytes para `/pt/` (HTML 395, CSS 48 e JavaScript 67.271), no mesmo build e com a mesma medida, somando o HTML e cada arquivo que ele carrega, em 2026-12-20. É a página de prova: a T06 explica no próprio PR o crescimento com o conteúdo de exemplo, e a Lead grava o valor novo aqui num PR de regras. Esta medida é do arquivo, e não da compressão do servidor que o Lighthouse vê na meta do JavaScript na abertura | não cresce sem motivo no PR |
| INP de visitas reais, no painel de Core Web Vitals do Cloudflare Web Analytics | a medir depois da publicação | até 200 ms (decisão da pessoa) |

## Exceções

Toda exceção tem dono, motivo e prazo de até 90 dias, e entra com a aprovação da pessoa (é mudança neste arquivo).

| ID | Regra | Caminho | Motivo | Dono | Vence |
|---|---|---|---|---|---|
| (nenhuma) | | | | | |
