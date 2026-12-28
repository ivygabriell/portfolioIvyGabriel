# Plano de implementação: Portfólio Ivy Gabriel · V1

Spec de origem: `SPEC.md` (aprovada em 2026-12-15, PR #46). Metas: `CONSTRAINTS.md` (PR #47). Requisitos: `processo/requisitos.md`. Substitui o plano da venda de serviços (PR #18), que está no histórico do Git.

Situação: **aprovado** pela pessoa em 2026-12-16 (PR #49) e refeito em 2026-12-24, quando ela decidiu estrear com a identidade nova. A Lead integra sozinha as tarefas marcadas "Lead integra". As marcadas "aprovo" esperam a pessoa, PR a PR, até que ela aprove a issue; desde o método 33.5.0, o PR que segue a issue aprovada a Lead integra, menos o que o `CLAUDE.md` lista em "Ajustes de aprovação". Em 2026-12-28 a pessoa pediu para publicar o MVP primeiro, e a Fase 4 foi refeita.

## Visão geral

A fundação, o conteúdo por arquivo, os idiomas e as verificações estão prontos e valem para qualquer desenho. O visual da "Bancada" sai da `main`, e a página é construída de novo, seção por seção, com o desenho aprovado em 2026-12-24. Ela está pronta com o conteúdo de exemplo. Falta o caminho até a publicação, na Fase 4.

**Onde estão as tarefas:** nas issues do GitHub, uma por tarefa. Esta lista é o índice. Cada tarefa é feita por uma Builder, numa sessão, com uma branch e um PR.

## Decisões de arquitetura

- **React gera as páginas no build e anima só as ilhas.** O que não tem estado nem evento não vai para o JavaScript do navegador.
- **O conteúdo entra por propriedades.** As seções não leem arquivos; a leitura e a validação ficam em `src/conteudo/`.
- **Primeiro a seção parada e completa, depois o movimento.** O movimento de cada seção é uma ilha que só carrega quando ela chega perto.
- **Um bot só.** O componente e os olhos ficam na base (T24), e as seções usam os dois.
- **O esquema do conteúdo muda uma vez** (T25), para as seções poderem correr em paralelo.
- **ADRs** em `processo/decisoes/`: 001 React e Vite, 002 Cloudflare e publicação, 003 medição só de visitas.

## O que só a pessoa pode fazer

| O quê | Trava |
|---|---|
| Registrar o `ivygabriel.com` e ligar os dois fatores na Cloudflare | passo 9 |
| Criar o site no Web Analytics e configurar o build no painel, com o roteiro da Lead | passo 9 |
| Ver a página pronta no celular e no computador e confirmar cada afirmação | passo 5 |
| Escrever a aprovação do PR do método, do PR do conteúdo e do PR da publicação | passos 2, 5 e 9 |

## Lista de tarefas

### Prontas, e valem para qualquer desenho

- [x] **T00 a T08** · Memória, código, páginas, testes de tela, metas, conteúdo, ligações, idiomas e 404 (#52, #20, #53 a #59).
- [x] **D1, D2 e T09 a T15** · A identidade "Bancada" e as seções dela (#50, #51, #60 a #63, #65, #66). O comportamento e o conteúdo ficam; o visual sai na T23.

### Fase 3A · Preparar

- [x] **D3 · Identidade nova: registro e telas que faltam** (#188; Designer, Padrão). O PR 1 traz os tokens e as capturas; o PR 2, o que falta desenhar, com a aprovação da pessoa.
- [x] **T23 · Tirar o visual da Bancada** (#189; Builder, Padrão, Lead integra).
- [x] **T24 · Base da identidade nova** (#190; Builder, Padrão, Lead integra; depende da T23 e do PR 1 da D3).
- [x] **T25 · Conteúdo para os requisitos novos** (#191; Builder, Profundo, aprovo; depende da T23 e dos requisitos aprovados).
- [x] **Prontos para fechar:** testes instáveis (#155, #152 e #153, no PR #160), `check:tarefa` mais rápido (#154, no PR #182; a issue 113 continua aberta) e o telefone só no currículo (#166 e #159). Os três são aprovo.
- [x] **T16 · Prévia do link e buscadores (R-07)** (#67; PR #169, aprovo). A imagem é trocada na T36.

**Ponto de controle 3A:** a `main` está sem a Bancada, com a base nova, e a folga de JavaScript para o topo está medida.

### Fase 3B · Seções (em paralelo, uma sessão para cada)

Primeiro as que decidem a visita; depois as outras.

- [x] **T26 · Topo (R-01)** (#192; Builder, Padrão, Lead integra; depende de T24).
- [x] **T27 · Projetos (R-03)** (#193; Builder, Padrão, Lead integra; depende de T24 e T25).
- [x] **T28 · Contato e currículo (R-06, R-12)** (#194; Builder, Padrão, Lead integra; depende de T24).
- [x] **T29 · Rodapé (R-06)** (#195; Builder, Padrão, Lead integra; depende de T24).
- [x] **T30 · Ecossistema (R-37)** (#196; Builder, Padrão, Lead integra; depende de T24 e T25).
- [x] **T31 · Quem constrói (R-38)** (#197; Builder, Padrão, Lead integra; depende de T24 e T25).
- [x] **T32 · Habilidades (R-11)** (#198; Builder, Padrão, Lead integra; depende de T24).
- [x] **T33 · Experiência (R-05)** (#199; Builder, Padrão, Lead integra; depende de T24 e T25).
- [x] **T34 · Sobre mim (R-19)** (#200; Builder, Padrão, Lead integra; depende de T24).
- [x] **T35 · Certificações (R-19)** (#201; Builder, Padrão, Lead integra; depende de T24 e T25).
- [x] **T36 · Página não encontrada e imagem de prévia (R-07, R-30)** (#202; Builder, Profundo, aprovo; depende da T24, do PR 2 da D3 e do PR #169).

**Ponto de controle 3B:** a página inteira funciona com o conteúdo de exemplo, nos três navegadores. A pessoa confere no próprio celular e no computador, e pede ajustes antes do conteúdo real.

### Fase 4 · MVP no ar (refeita em 2026-12-28)

A pessoa pediu para publicar primeiro e lapidar depois. A Lead segue os passos sem parar e só chama a pessoa num desvio do plano, numa descoberta que muda o plano, numa tela nova ou no que é só dela.

- [ ] **1 · O copiar do e-mail não se perde na subida da seção** (#260; Builder, Padrão). Vem primeiro porque trava o CI dos outros.
- [ ] **2 · Integrar o que está quase pronto:** o método 33.5.0 (PR #264, espera a pessoa), os testes do rodapé (PR #263), a troca de idioma (PR #259), a página 15% menor no computador (PR #257) e o menu no Safari (#261, com a correção já escrita).
- [ ] **3 · A Cloudflare não publica conteúdo de exemplo** (#124; Builder, Profundo).
- [ ] **4 · Medição conferida (R-10)** (T19, #70; Profundo). Quase tudo já está na `main`.
- [ ] **5 · Conteúdo real** (T18, #69; Builder, Profundo; espera sempre a pessoa).
- [ ] **6 · Revisão final da página (R-33)** (T17, #68; Lead, Padrão).
- [ ] **7 · Pronto para publicar** (T21, #72; Lead, Profundo). Inclui o portão de produção: a versão só vai ao ar quando a pessoa a promove no painel.
- [ ] **8 · Auditoria de segurança** (#266; Profundo): cerca de 47 agentes e 1 hora. Corre junto do passo 7.
- [ ] **9 · Publicar (R-15)** (T22, #73; Lead, Profundo; espera sempre a pessoa).

**Ponto de controle 4:** `ivygabriel.com` responde em português e inglês. A Lead atualiza a memória.

### Fase 5 · Lapidar, depois da publicação

- [ ] **A altura da seção Projetos**, que faz o menu parar fora do lugar com a página recém-aberta (issue 250). É o primeiro da fila.
- [ ] **T20 · README e documentação** (issue 71), com `metodo:project-showcase`.
- [ ] O currículo em inglês, o HSTS e um projeto acrescentado pela pessoa seguindo só o guia.
- [ ] Os outros bugs e as tarefas de testes, CI e política, inclusive o PR 262.
- [ ] Atividade no GitHub, filtros de projetos e tema escuro, se a pessoa quiser.

## Caminho mais curto

Passo 1 → passo 2 → 3 → 4 → 5 → 6, com 7 e 8 em paralelo → 9. **O que mais pode atrasar é o que depende da pessoa:** o domínio, a conta e as três aprovações.

## Riscos e o que fazer

| Risco | Impacto | Como tratar |
|---|---|---|
| As animações passam do limite de JavaScript | alto | só o topo carrega na abertura; o resto, quando chega perto; se não couber, muda o efeito |
| O protótipo só foi testado no Chromium | alto | cada seção passa nos três motores antes de entrar |
| Faltam projetos prontos | alto | o site publica com 2 projetos bons; os do roadmap entram depois, por arquivo |
| O build da Cloudflare não separa construir de publicar | alto | o passo 7 confirma na documentação e prova na prévia; se não der, a decisão volta à pessoa |
| A CSP ou a 404 não funcionam como a documentação diz | médio | a T02 prova antes das seções; se não der, a decisão vai à pessoa |
| O CI fica lento com nove projetos de tela | médio | a T03 mede e divide em partes paralelas, sem tirar teste |
| Um dado pessoal entra no repositório público | alto | verificação antes do primeiro push e aprovação da pessoa na T18 |

## Perguntas em aberto

1. ~~Os princípios de código~~: definidos em 2026-12-20 (`SPEC.md`, "Princípios de código").
2. ~~Identidade~~: decidida em 2026-12-24.
