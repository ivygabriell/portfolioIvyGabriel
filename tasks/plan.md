# Plano de implementação: Site Ivy Gabriel · V1

> **Suspenso em 2026-12-15.** A pessoa mudou o objetivo do site: de vender serviços para ser contratada como dev. Não construa nada a partir deste documento até a Lead reescrevê-lo com base nos requisitos novos (`processo/requisitos.md`).

Spec de origem: `SPEC.md` (aprovada em 2026-12-11, PR #16). Metas: `CONSTRAINTS.md` (aprovado em 2026-12-11, PR #17). Desenho: `processo/telas/` (PR #14). Requisitos: `processo/requisitos.md`.

Situação: **proposto**, à espera da aprovação da pessoa. A aprovação do plano cobre a integração das tarefas fora da lista do aprovo; as tarefas que tocam a área "regras" ou publicam continuam pedindo a aprovação dela, PR a PR.

## Visão geral

O site é construído em fatias verticais. Primeiro vêm as regras e a fundação, que instala as ferramentas e prova cada meta do `CONSTRAINTS.md`. Depois vêm a base visual com os idiomas e o conteúdo por arquivo. Em seguida, a página é construída seção a seção, na ordem de prioridade dos requisitos, com a conversa (R-06) cedo, porque é a conversão. Por fim entram a medição, o domínio e a primeira publicação. Cada tarefa é uma issue do GitHub, feita por uma Builder numa sessão, com uma branch e um PR. A Lead revisa e integra.

**Onde estão as tarefas:** nas issues do GitHub, uma por tarefa, abertas depois da aprovação deste plano com o formulário de tarefa e os critérios `[auto]` e `[manual]` do requisito. A lista abaixo é o índice, e o número da issue entra ao lado de cada tarefa quando ela for aberta.

## Decisões de arquitetura

- **Astro estático, sem framework de interface.** O JavaScript fica em módulos `.ts` importados por `<script>` processados, sem ilhas `client:*`, para não gerar script em linha (`CONSTRAINTS.md`, "Nada em linha").
- **Conteúdo em coleções com esquemas Zod (R-04).** A página é montada a partir do conteúdo, e o build falha quando o conteúdo está errado.
- **Tokens gerados do Penpot.** `processo/telas/tokens.json` vira `src/styles/tokens.css` por script, para o CSS não repetir valores.
- **A conversa separa a interface do motor (R-06 c).** A interface conversa com um motor por uma interface pequena. O roteiro é o primeiro motor, e a IA entra depois, por outra tarefa com contrato próprio.
- **Publicação por uma branch `producao`.** A `main` só gera prévia, e publicar é um PR da `main` para a `producao` com a aprovação da pessoa.
- **ADRs.** A fundação registra em `processo/decisoes/` as decisões caras de reverter: `001-astro-estatico.md`, `002-cloudflare-e-publicacao.md` e `003-medicao-so-visitas.md`.

## Lista de tarefas

Trilha e sessão de cada tarefa, pela tabela "Quanto verificar" de `processo/DESENVOLVIMENTO.md`. "Aprovo" marca os PRs que esperam a aprovação da pessoa.

### Fase 1 · Regras e fundação (em sequência)

- [ ] **T00 · Política para a stack** (Lead, Profundo, aprovo).
  - Põe na área "regras" de `processo/aprovacoes.json` os arquivos que sustentam as metas (lista do `CONSTRAINTS.md`).
  - Faz o PR para a `producao` sempre pedir a pessoa, com o teste da política.
  - Deixa um roteiro para a pessoa criar o ruleset da `producao`.
  - Resolve a issue #7.
  - **Aceite:** um PR de exemplo que toca `public/_headers`, ou que mira a `producao`, sai como "precisa"; os testes da política passam.
- [ ] **T01 · Fundação: código, testes e CI** (Builder, Profundo, aprovo, porque toca os workflows e a configuração das ferramentas). Cria:
  - o esqueleto Astro e TypeScript estrito;
  - ESLint (com as regras do piso), Prettier, Vitest com o script de cobertura do diff, e gitleaks com o `.gitleaks.toml`;
  - o `check:tarefa` e o job do CI;
  - os ADRs 001 a 003.
  - **Aceite:** cada linha do `CONSTRAINTS.md` de código, testes, segredos e texto literal tem a prova na issue (viola, limpo, controle positivo, erro da ferramenta); o `check:tarefa` roda em até 90 s.
- [ ] **T02 · Fundação: tela, acessibilidade, desempenho e saída** (Builder, Profundo, aprovo). Cria:
  - Playwright com os projetos celular e desktop sobre `wrangler dev`;
  - axe, Lighthouse CI e osv-scanner com o filtro;
  - a variável `AMBIENTE` e os três builds do CI;
  - `public/_headers` por ambiente e `_redirects`;
  - os testes de cabeçalhos, "Nada em linha" e redirecionamentos.
  - Tudo sobre uma página de prova com um `<script>` processado.
  - **Aceite:** as linhas restantes do `CONSTRAINTS.md` provadas na issue, menos "Publicado igual ao build".
- [ ] **T03 · Valores de partida das métricas** (Lead, Profundo, aprovo). Preenche a tabela "Medido" do `CONSTRAINTS.md` com os números da fundação.

**Ponto de controle 1:** CI completo e verde na `main`; cada meta com prova registrada; a Lead resume à pessoa o que cada verificação barra.

### Fase 2 · Base do site (em sequência)

- [ ] **T04 · Base visual e idiomas (R-02)** (Builder, Padrão). Cria:
  - os tokens gerados e as fontes servidas pelo site;
  - o esqueleto da página mobile-first: menu e rodapé sem conteúdo;
  - as rotas `/pt/` e `/en/`, a troca de idioma e o redirecionamento de `/`;
  - a falha do build quando falta uma tradução.
  - **Aceite:** os critérios do R-02.
- [ ] **T05 · Conteúdo por arquivo (R-04)** (Builder, Padrão).
  - Coleções com esquemas: serviços, projetos, "para quem eu trabalho", passos, textos do site e contato.
  - A validação do R-04 e a leitura de `WHATSAPP_NUMERO`.
  - O conteúdo de exemplo com as fixtures.
  - **Aceite:** os critérios do R-04, um caso de fixture por regra.
- [ ] **T06 · Topo (R-01)** (Builder, Padrão).
  - O título em escala extrema, com o vídeo dentro da linha (pôster, pausa e movimento reduzido).
  - O botão de orçamento, que fica fixo no celular quando o topo sai da tela.
  - O menu completo.
  - **Aceite:** os critérios do R-01; as capturas do topo em 320, 360, 768, 1024, 1280 e 1440; LCP no celular dentro da meta.

**Ponto de controle 2:** a Lead mostra à pessoa o topo na prévia, no celular e no desktop.

### Fase 3 · A conversa (em sequência)

- [ ] **T07 · Contato e caminho sem JavaScript (R-06 a)** (Builder, Profundo).
  - A seção "vamos conversar" com o link do WhatsApp, o e-mail em texto e "copiar e-mail" (copiado e erro).
  - Os botões de orçamento levam ao contato quando não há JavaScript.
  - **Aceite:** os critérios da tarefa (a) do R-06, inclusive "Contato fora do texto".
- [ ] **T08 · Painel da conversa (R-06 b, parte 1)** (Builder, Profundo).
  - A abertura a partir do botão clicado e o fechamento com Escape, × ou o véu.
  - O foco preso no painel e devolvido ao botão.
  - Os balões, o "digitando" e os chips, com as animações das fichas da identidade e o movimento reduzido.
  - **Aceite:** os estados 01, 02, 04 e 09 de `processo/telas/`, a conversa inteira só com o teclado e o axe em cada estado.
- [ ] **T09 · Roteiro e envio (R-06 b, parte 2)** (Builder, Profundo).
  - As cinco perguntas e a validação (resposta vazia, 500 caracteres).
  - O resumo com o aviso, recomeçar e o serviço pré-escolhido.
  - A função pura que monta o `wa.me` e o `mailto:`.
  - **Aceite:** os critérios restantes da tarefa (b), inclusive os textos maliciosos e "Conversa não vaza"; os estados 03, 05, 06, 07 e 08.
- [ ] **T10 · Fronteira do motor (R-06 c)** (Builder, Profundo).
  - A interface do motor, com o roteiro como primeiro motor e um motor falso nos testes.
  - A queda para o roteiro em 8 s.
  - A regra de dependência no CI.
  - **Aceite:** os critérios da tarefa (c).

**Ponto de controle 3:** a Lead mostra à pessoa a conversa completa na prévia e faz a verificação com leitor de tela (VoiceOver e NVDA), registrada na issue.

### Fase 4 · As outras seções (até duas em paralelo, uma por seção)

- [ ] **T11 · Serviços (R-14)** (Builder, Padrão). O índice numerado de 01 a 04, o botão "pedir orçamento" que abre a conversa com o serviço, e a prévia que segue o cursor só com mouse.
- [ ] **T12 · Projetos (R-03)** (Builder, Padrão). O mosaico assimétrico, os tipos `proprio` e `cliente` (com a autorização), o estado sem demonstração e a seção que some sem projetos.
- [ ] **T13 · Para quem eu trabalho (R-17)** (Builder, Padrão). A faixa inclinada com pausa e movimento reduzido.
- [ ] **T14 · Como eu trabalho (R-18)** (Builder, Padrão). A escada de quatro palavras, com a linha que se desenha ao rolar.
- [ ] **T15 · Sobre mim (R-19)** (Builder, Padrão). A frase que recorta o retrato, com imagem.
- [ ] **T16 · Aviso de privacidade (R-16)** (Builder, Padrão). A página em pt e en, com os sete pontos e o link no rodapé e no resumo da conversa.
- [ ] **T17 · Prévia ao compartilhar (R-07)** (Builder, Padrão). As imagens de 1200 × 630 em pt e en, com as tags Open Graph e Twitter e as URLs absolutas.

Aceite de cada seção: os critérios do requisito, as capturas de `processo/telas/` em 360 e 1280, e o axe e o Lighthouse dentro das metas.

**Ponto de controle 4:** a página inteira na prévia, com o conteúdo de exemplo. A Lead mostra à pessoa e pede o conteúdo real que faltar.

### Fase 5 · Publicação (em sequência)

- [ ] **T18 · Conteúdo real** (Builder, Básico). Troca o conteúdo de exemplo pelo material da pessoa, com a revisão de texto dela.
- [ ] **T19 · Medição (R-10)** (Builder, Profundo). O script do Cloudflare Web Analytics só na produção, por arquivo externo. **Aceite:** os critérios do R-10.
- [ ] **T20 · Domínio e publicação (R-15)** (Lead e pessoa, Profundo).
  - O roteiro da conta e do DNS, que a pessoa executa: 2FA, trava, SPF, DMARC e MX nulo, desligar a ofuscação de e-mail, o Rocket Loader e a injeção automática.
  - O `scripts/conferir-publicacao.mjs`.
  - A auditoria de segurança da Cloudflare antes da primeira publicação, com a aprovação própria da pessoa.
  - O PR da `main` para a `producao` (aprovo).
  - **Aceite:** os critérios do R-15 e a linha "Publicado igual ao build" provada na prévia e na produção.

**Ponto de controle 5:** o site no ar em `ivygabriel.com`; a Lead atualiza a memória e abre a issue do HSTS.

## Paralelismo

- As fases 1, 2, 3 e 5 andam em sequência, porque cada tarefa depende da anterior (regras, fundação, base, conteúdo, conversa).
- Na fase 4, até duas seções correm juntas, uma por Builder. Cada seção vive na própria pasta de `src/components/`, e só a página inicial as compõe. O conflito fica pequeno, e a Lead integra uma de cada vez.
- O conteúdo real (T18) pode ser preparado pela pessoa a qualquer momento, e a tarefa entra quando o material chegar.

## Riscos e mitigações

| Risco | Impacto | Mitigação |
|---|---|---|
| O Astro gera script ou estilo em linha que a CSP bloqueia | Alto | A fundação (T02) prova a saída com um `<script>` processado; se não houver saída limpa, a decisão volta à pessoa antes da construção |
| A Cloudflare não aplica o `_headers` à 404 ou aos redirecionamentos, ou não separa variáveis por branch | Médio | A T02 confirma na documentação; se a plataforma não permitir a meta, a exceção vai à pessoa |
| O vídeo e as animações do topo estouram o LCP ou o CLS no celular | Médio | Pôster como LCP, com tamanho fixo; o vídeo baixa depois do `load`; o título não começa invisível; a meta é cobrada no PR do topo (T06) |
| As Builders simplificam o desenho "fora do comum" | Médio | O contrato de cada tela no `design-system.md` entra no aceite; a Lead compara com as capturas, e o Designer revisa quando houver dúvida |
| Muitos PRs esperando a pessoa na fase 1 | Baixo | Só T00 a T03 e T20 pedem a aprovação dela; o resto a Lead integra depois da revisão da trilha |
| O conteúdo real atrasa a publicação | Médio | A construção usa o conteúdo de exemplo; a T18 entra quando o material chegar |

## Perguntas em aberto

- O conteúdo real (frase do topo, vídeo, foto, projetos, textos dos serviços, e-mail profissional, prazo de guarda dos dados): a pessoa entrega até o ponto de controle 4.
- As cinco perguntas do roteiro (R-06): as propostas valem até a pessoa ajustar, no máximo até a T09.
