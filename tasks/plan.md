# Plano de implementação: Portfólio Ivy Gabriel · V1

Spec de origem: `SPEC.md` (aprovada em 2026-12-15, PR #46). Metas: `CONSTRAINTS.md` (PR #47). Requisitos: `processo/requisitos.md`. Substitui o plano da venda de serviços (PR #18), que está no histórico do Git.

Situação: **aprovado** pela pessoa em 2026-12-16 (PR #49) e refeito em 2026-12-24, quando ela decidiu estrear com a identidade nova. A Lead integra sozinha as tarefas marcadas "Lead integra". As marcadas "aprovo" esperam a pessoa, PR a PR, até que ela aprove a issue; desde o método 33.5.0, o PR que segue a issue aprovada a Lead integra, menos o que o `CLAUDE.md` lista em "Ajustes de aprovação".

## Visão geral

A fundação, o conteúdo por arquivo, os idiomas e as verificações estão prontos e valem para qualquer desenho. O visual da "Bancada" sai da `main`, e a página é construída de novo, seção por seção, com o desenho aprovado em 2026-12-24. O fim é o mesmo: conteúdo real, revisão, medição, README e publicação.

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
| Aprovar as telas que faltam (#188) | T36 e o acabamento em 768 |
| Confirmar se o nome da empresa pode aparecer, o texto do freelance e a frase do IvyAIDevelopment | T18 |
| Mandar o conteúdo real: projetos, experiência, certificações, habilidades, textos, PDFs, foto (opcional), e-mail profissional e links | T18 |
| Decidir o portão de produção (issue #41) e criar a branch `producao` protegida, com o roteiro da Lead | T21 |
| Registrar o domínio e configurar a Cloudflare, com o roteiro da Lead | T19 e T22 |

## Lista de tarefas

### Prontas, e valem para qualquer desenho

- [x] **T00 a T08** · Memória, código, páginas, testes de tela, metas, conteúdo, ligações, idiomas e 404 (#52, #20, #53 a #59).
- [x] **D1, D2 e T09 a T15** · A identidade "Bancada" e as seções dela (#50, #51, #60 a #63, #65, #66). O comportamento e o conteúdo ficam; o visual sai na T23.

### Fase 3A · Preparar

- [ ] **D3 · Identidade nova: registro e telas que faltam** (#188; Designer, Padrão). O PR 1 traz os tokens e as capturas; o PR 2, o que falta desenhar, com a aprovação da pessoa.
- [ ] **T23 · Tirar o visual da Bancada** (#189; Builder, Padrão, Lead integra).
- [ ] **T24 · Base da identidade nova** (#190; Builder, Padrão, Lead integra; depende da T23 e do PR 1 da D3).
- [ ] **T25 · Conteúdo para os requisitos novos** (#191; Builder, Profundo, aprovo; depende da T23 e dos requisitos aprovados).
- [ ] **Prontos para fechar:** testes instáveis (#155, #152 e #153, no PR #160), `check:tarefa` mais rápido (#154, no PR #182, e #113) e o telefone só no currículo (#166 e #159). Os três são aprovo.
- [ ] **T16 · Prévia do link e buscadores (R-07)** (#67; PR #169, aprovo). A imagem é trocada na T36.

**Ponto de controle 3A:** a `main` está sem a Bancada, com a base nova, e a folga de JavaScript para o topo está medida.

### Fase 3B · Seções (em paralelo, uma sessão para cada)

Primeiro as que decidem a visita; depois as outras.

- [ ] **T26 · Topo (R-01)** (#192; Builder, Padrão, Lead integra; depende de T24).
- [ ] **T27 · Projetos (R-03)** (#193; Builder, Padrão, Lead integra; depende de T24 e T25).
- [ ] **T28 · Contato e currículo (R-06, R-12)** (#194; Builder, Padrão, Lead integra; depende de T24).
- [ ] **T29 · Rodapé (R-06)** (#195; Builder, Padrão, Lead integra; depende de T24).
- [ ] **T30 · Ecossistema (R-37)** (#196; Builder, Padrão, Lead integra; depende de T24 e T25).
- [ ] **T31 · Quem constrói (R-38)** (#197; Builder, Padrão, Lead integra; depende de T24 e T25).
- [ ] **T32 · Habilidades (R-11)** (#198; Builder, Padrão, Lead integra; depende de T24).
- [ ] **T33 · Experiência (R-05)** (#199; Builder, Padrão, Lead integra; depende de T24 e T25).
- [ ] **T34 · Sobre mim (R-19)** (#200; Builder, Padrão, Lead integra; depende de T24).
- [ ] **T35 · Certificações (R-19)** (#201; Builder, Padrão, Lead integra; depende de T24 e T25).
- [ ] **T36 · Página não encontrada e imagem de prévia (R-07, R-30)** (#202; Builder, Profundo, aprovo; depende da T24, do PR 2 da D3 e do PR #169).

**Ponto de controle 3B:** a página inteira funciona com o conteúdo de exemplo, nos três navegadores. A pessoa confere no próprio celular e no computador, e pede ajustes antes do conteúdo real.

### Fase 4 · Lançamento

- [ ] **T17 · Revisão final da página (R-33)** (#68; Lead, com `accessibility-auditor` e `web-performance-auditor`, Padrão).
  - **Aceite:** os achados graves estão corrigidos, cada um na própria issue.
- [ ] **T18 · Conteúdo real** (#69; Builder, Profundo, aprovo: traz dados pessoais). Os PDFs e a foto passam pelo `scripts/dados-pessoais.mjs` antes do primeiro push.
  - **Aceite:** nenhum item de exemplo (a Experiência pode ir com o texto provisório do R-05); a pessoa confirmou cada afirmação e consegue explicá-la; ela acrescentou um projeto seguindo só o guia.
- [ ] **T19 · Medição (R-10)** (#70; Builder, Profundo, aprovo; depende da conta na Cloudflare).
  - **Aceite:** o script só existe na produção, e o site funciona com ele bloqueado.
- [ ] **T20 · README e documentação** (#71; Lead, com `metodo:project-showcase`, Padrão; depende das T17 e T18).
  - **Aceite:** explica o projeto a quem avalia, diz o que a IA gerou, e cada imagem foi revisada antes do push.
- [ ] **T21 · Pronto para publicar** (#72; Lead, Profundo, aprovo). Decisão da issue #41, branch `producao` protegida e `scripts/conferir-publicacao.mjs`. A Lead leva à pessoa o custo da auditoria completa de segurança antes de rodá-la.
  - **Aceite:** a prévia publicada é igual ao build; nenhum achado crítico ou alto em aberto.
- [ ] **T22 · Domínio e publicação (R-15)** (#73; Lead, Profundo, aprovo; depende de todas). Um PR da `main` para a `producao`.
  - **Aceite:** `ivygabriel.com` responde em `/pt/` e `/en/` com HTTPS; a conferência passa no domínio; a prévia do link aparece certa no LinkedIn.

**Ponto de controle 4:** o site está no ar. A Lead atualiza a memória, e a pessoa decide o que entra depois: atividade no GitHub, filtros ou tema escuro.

## Caminho mais curto

T23 → T24 → as seções em paralelo → T17 → T18 → T19 → T20 → T21 → T22. **O que mais pode atrasar é o que depende da pessoa:** as aprovações, o conteúdo real, o domínio e a conta na Cloudflare.

## Riscos e o que fazer

| Risco | Impacto | Como tratar |
|---|---|---|
| As animações passam do limite de JavaScript | alto | só o topo carrega na abertura; o resto, quando chega perto; se não couber, muda o efeito |
| O protótipo só foi testado no Chromium | alto | cada seção passa nos três motores antes de entrar |
| Faltam projetos prontos | alto | o site publica com 2 projetos bons; os do roadmap entram depois, por arquivo |
| A CSP ou a 404 não funcionam como a documentação diz | médio | a T02 prova antes das seções; se não der, a decisão vai à pessoa |
| O CI fica lento com nove projetos de tela | médio | a T03 mede e divide em partes paralelas, sem tirar teste |
| Um dado pessoal entra no repositório público | alto | verificação antes do primeiro push e aprovação da pessoa na T18 |

## Perguntas em aberto

1. ~~Os princípios de código~~: definidos em 2026-12-20 (`SPEC.md`, "Princípios de código").
2. ~~Identidade~~: decidida em 2026-12-24.
