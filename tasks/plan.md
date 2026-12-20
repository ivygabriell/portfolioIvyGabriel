# Plano de implementação: Portfólio Ivy Gabriel · V1

Spec de origem: `SPEC.md` (aprovada em 2026-12-15, PR #46). Metas: `CONSTRAINTS.md` (PR #47). Requisitos: `processo/requisitos.md` (PR #45). Substitui o plano da venda de serviços (PR #18), que está no histórico do Git.

Situação: **aprovado** pela pessoa em 2026-12-16 (PR #49). A Lead integra sozinha as tarefas marcadas "Lead integra". As marcadas "aprovo" esperam a pessoa, PR a PR.

## Visão geral

O trabalho corre em duas frentes até a Fase 3. **Desenho:** a pessoa e o Designer definem a identidade e as telas novas. **Código:** a fundação, o conteúdo por arquivo e os idiomas, que não dependem do desenho. Com as telas aprovadas, a página é construída seção por seção. Por fim entram o conteúdo real, a medição, o README e a publicação.

**Onde estão as tarefas:** nas issues do GitHub, uma por tarefa, abertas em 2026-12-16. Esta lista é o índice, com o número de cada issue. Cada tarefa é feita por uma Builder, numa sessão, com uma branch e um PR.

## Decisões de arquitetura

- **React gera as páginas no build e anima só as ilhas.** O que não tem estado nem evento não vai para o JavaScript do navegador.
- **O conteúdo entra por propriedades.** As seções não leem arquivos; a leitura e a validação ficam em `src/conteudo/`.
- **As dependências da spec entram todas na T01.** O `package.json` está na área "regras", e cada mudança nele espera a pessoa. Assim, as seções não param por isso.
- **A base visual já deixa o lugar de cada seção.** Duas Builders podem trabalhar em seções diferentes sem mexer no mesmo arquivo.
- **ADRs** em `processo/decisoes/`: 001 React e Vite, 002 Cloudflare e publicação, 003 medição só de visitas.

## O que só a pessoa pode fazer

| O quê | Trava |
|---|---|
| Criar o arquivo novo no Penpot e mandar de 1 a 3 referências | D1 |
| Escolher a identidade e aprovar as telas | D2 e a Fase 3 |
| Definir os princípios de código | T06, a primeira que escreve código do site |
| Mandar o conteúdo real: projetos, experiência, certificações, habilidades, textos, PDFs, foto (opcional), e-mail profissional e links | T18 |
| Decidir o portão de produção (issue #41) e criar a branch `producao` protegida, com o roteiro da Lead | T21 |
| Registrar o domínio e configurar a Cloudflare, com o roteiro da Lead | T19 e T22 |

## Lista de tarefas

### Frente de desenho (em paralelo com as Fases 1 e 2)

- [ ] **D1 · Direções visuais e identidade** (#50; Designer, Padrão). Duas ou três direções no arquivo novo, no celular e no desktop.
  - **Aceite:** a pessoa escolheu uma; cores, letras e movimento viram tokens com contraste AA conferido.
- [ ] **D2 · Telas** (#51; Designer, Padrão; depende de D1). Todas as seções, menu, rodapé, 404, imagem de prévia e estados, em 360, 768 e 1280.
  - **Aceite:** telas aprovadas pela pessoa e registradas em `processo/telas/`, no lugar das antigas; os estados citados nos requisitos estão todos lá.

### Fase 1 · Fundação (em sequência)

- [ ] **T00 · Memória do projeto** (#52; Lead, Profundo, aprovo). Troca a memória da venda de serviços pela do portfólio. Vem antes de qualquer Builder, porque toda sessão a lê.
  - **Aceite:** nenhuma decisão revogada aparece como válida.
- [ ] **T01 · Código, testes e CI** (#20; Builder, Profundo, aprovo). Reaproveita o PR #44 e troca o Astro por React, TypeScript e Vite. Instala as dependências da spec.
  - **Aceite:** as linhas de tipos, lint, unitários, cobertura, segredos e texto literal, e o piso, têm prova na issue; o `check:tarefa` roda em até 90 s; ADRs 001 a 003 escritos.
- [ ] **T02 · Geração das páginas e cabeçalhos** (#53; Builder, Profundo, aprovo; depende da T01). `gerar.tsx`, a variável `AMBIENTE`, `_headers`, `_redirects` e o gerador de `tokens.css`, sobre uma página de prova com uma ilha.
  - **Aceite:** CSP, "Nada em linha", "Texto como texto" e redirecionamentos têm prova; as três dúvidas de "A confirmar na fundação" da spec estão respondidas com a fonte.
- [ ] **T03 · Testes de tela e acessibilidade** (#54; Builder, Profundo, aprovo; depende da T02). Playwright com nove projetos, axe e "Sem rastro de quem visita".
  - **Aceite:** cada linha tem prova que falha e prova limpa; os nove projetos rodam no CI.
- [ ] **T04 · Desempenho, dependências e dados pessoais** (#55; Builder, Profundo, aprovo; depende da T03). Lighthouse CI, osv-scanner e `scripts/dados-pessoais.mjs`.
  - **Aceite:** LCP, CLS, TBT, 100 KB, dependências, PDFs e fotos têm prova; o tempo do CI está registrado.
- [ ] **T05 · Regras depois da fundação** (#56; Lead, Profundo, aprovo; depende da T04). Valores de partida na tabela "Medido", os caminhos que faltam na política (issue #43) e os comandos em `processo/DESENVOLVIMENTO.md`.
  - **Aceite:** os testes da política passam; a issue #43 está fechada ou com o resto justificado.

**Ponto de controle 1:** CI completo e verde na `main`, e cada meta com prova. A Lead resume à pessoa o que cada verificação barra.

### Fase 2 · Conteúdo e idiomas (não dependem do desenho)

- [ ] **T06 · Conteúdo por arquivo (R-04)** (#57; Builder, Padrão, Lead integra; depende da T05 e dos princípios de código). Esquemas, leitura e mensagens de erro, com conteúdo de exemplo marcado e o guia `docs/conteudo.md`.
  - **Aceite:** cada regra de validação do R-04 tem uma fixture que faz o build falhar, citando o arquivo e o campo; item marcado como exemplo barra o build de produção.
- [ ] **T07 · Ligações entre os itens (R-11, R-03)** (#58; Builder, Padrão, Lead integra; depende da T06). Categorias de habilidades sem item repetido, ordem dos projetos e autorização do nome de cliente.
  - **Aceite:** os critérios `[auto]` de validação do R-03 e do R-11 passam.
- [ ] **T08 · Idiomas e página não encontrada (R-02, R-30)** (#59; Builder, Padrão, Lead integra; depende da T06). Rotas `/pt/` e `/en/`, detecção na raiz, troca de idioma na mesma seção e as duas 404.
  - **Aceite:** os critérios `[auto]` do R-02 e do R-30 passam, também sem JavaScript.

**Ponto de controle 2:** o site abre nos dois idiomas, sem estilo final, com o conteúdo de exemplo. A pessoa edita um arquivo e vê a mudança na prévia local.

### Fase 3 · Seções (dependem de D2)

- [ ] **T09 · Base visual** (#60; Builder, Padrão, Lead integra; depende da T08 e de D2). Tokens, fontes, cabeçalho, menu, rodapé, 404 e o lugar de cada seção.
  - **Aceite:** bate com as telas em 360, 768 e 1280; teclado e foco funcionam; o menu esconde seção vazia.
- [ ] **T10 · Topo (R-01)** (#61; Builder, Padrão, Lead integra; depende da T09).
  - **Aceite:** nome, título, nível, modalidade, frase e botões visíveis sem rolar em 360 × 640 e 1280 × 720.
- [ ] **T11 · Projetos (R-03)** (#62; Builder, Padrão, Lead integra; depende das T07 e T09).
  - **Aceite:** os critérios `[auto]` do R-03 passam, com os três estados e "sem demonstração online".
- [ ] **T12 · Habilidades (R-11)** (#63; Builder, Padrão, Lead integra; depende das T07 e T09).
  - **Aceite:** categorias, itens e contagem certos nos dois idiomas, também sem JavaScript; categoria vazia some.
- [ ] **T13 · Experiência (R-05)** (#64; Builder, Padrão, Lead integra; depende da T09).
  - **Aceite:** ordem, vínculo e "atual" ou "present" certos nos dois idiomas; o rolo acompanha a rolagem, e tudo fica visível com movimento reduzido ou sem JavaScript.
- [ ] **T14 · Contato e currículo (R-06, R-12)** (#65; Builder, Padrão, Lead integra; depende da T09). Ilha "copiar e-mail" e botões do PDF, com um PDF de fixture.
  - **Aceite:** copiar funciona, avisa e tem alternativa; sem o PDF de um idioma, o botão some só nele.
- [ ] **T15 · Sobre mim, prêmio e certificações (R-19)** (#66; Builder, Padrão, Lead integra; depende da T09).
  - **Aceite:** texto, soft skills, prêmio e certificações aparecem nos dois idiomas; sem uma das partes, só ela some.
- [ ] **T16 · Prévia do link e buscadores (R-07)** (#67; Builder, Padrão, Lead integra; depende da T10).
  - **Aceite:** Open Graph, mapa do site, `robots.txt` e dados estruturados certos nos dois idiomas, sem o e-mail.

As tarefas T10 a T15 podem correr em duplas.

**Ponto de controle 3:** a página inteira funciona com o conteúdo de exemplo. A pessoa confere no próprio celular e no computador, e pede ajustes antes do conteúdo real.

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

T00 → T01 → T02 → T03 → T04 → T05 → T06 → T08 → T09 → T10 → T16 → T17 → T18 → T20 → T21 → T22. A T09 também espera D2. **O desenho e o conteúdo real são o que mais pode atrasar a publicação**, porque dependem da pessoa. As fases 1 e 2 andam sem eles.

## Riscos e o que fazer

| Risco | Impacto | Como tratar |
|---|---|---|
| O desenho demora | alto | as fases 1 e 2 não dependem dele |
| Faltam projetos prontos | alto | o site publica com 2 projetos bons; os do roadmap entram depois, por arquivo |
| O React e o desenho passam de 100 KB | médio | movimento com CSS; a T04 mede cedo, antes das seções |
| A CSP ou a 404 não funcionam como a documentação diz | médio | a T02 prova antes das seções; se não der, a decisão vai à pessoa |
| O CI fica lento com nove projetos de tela | médio | a T03 mede e divide em partes paralelas, sem tirar teste |
| Um dado pessoal entra no repositório público | alto | verificação antes do primeiro push e aprovação da pessoa na T18 |

## Perguntas em aberto

1. ~~Os princípios de código~~: definidos em 2026-12-20 (`SPEC.md`, "Princípios de código").
2. As referências e o arquivo novo do Penpot, antes da D1.
