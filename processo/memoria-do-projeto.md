---
name: portfolio-ivy-gabriel
description: estado, decisões e pendências do portfólio de contratação de Ivy Gabriel
type: project
---

Estado (2026-12-16): em 2026-12-15 a pessoa **trocou o objetivo do projeto**. O site deixa de vender serviços e passa a ser um portfólio para ela ser contratada como dev. Requisitos (PR #45), spec (PR #46), metas (PR #47) e plano (PR #49) foram refeitos e aprovados. Método na versão 22.0.0 (PR #48) e, desde 2026-12-27, na 33.5.0. O andamento está em `tasks/plan.md` e nas issues. Repositório `github.com/ivygabriell/portfolioIvyGabriel`, público.

Trilha da entrega: **Profundo** (projeto novo), com as tarefas classificadas uma a uma em `tasks/plan.md` e nas issues.

Quem é a pessoa e como trabalha:
- Responde em português, de forma curta, e prefere publicar logo e ir melhorando.
- Vem do suporte e estuda para dev júnior full stack, com Java e React. O código do site precisa ser algo que ela consiga explicar numa entrevista.
- Aprova plano e spec por marco. Desde o método 33.5.0, o PR que segue sem desvio uma issue aprovada por ela a Lead integra, também em segurança, dados e regras. Continuam PR a PR, sempre: a publicação, o que não se desfaz, a própria política e o que sai da issue. O resto a Lead integra. A mensagem para ela traz o resultado e, no fim, o que depende dela.
- A trava só reconhece a frase exata de aprovação; "aprovado" não registra. Ao pedir, dizer a palavra e o número separados. O plano e a issue também pedem a frase exata, e editar a issue depois derruba a aprovação. Para a spec, basta a mensagem inequívoca dela.

Decisões da pessoa que valem:
- **Objetivo (2026-12-15):** entrevistas para dev full stack júnior, Java e React, remoto ou híbrido. Título "Full Stack Developer".
- **Foco:** só este portfólio. Os projetos do roadmap de estudos são construídos fora daqui, por ela.
- **Seções, nesta ordem:** topo, projetos, habilidades, experiência, sobre mim e certificações, contato, rodapé.
- **Honestidade:** o site só afirma o que ela sustenta numa entrevista; "usei em projeto" e "estudando agora" são listas separadas.
- **Stack (2026-12-15):** React e TypeScript com Vite, páginas geradas no build e React no navegador só nas partes interativas. Sem servidor e sem Java no site. JavaScript na abertura até 100 KB comprimidos, com a medição incluída.
- **IA:** o README diz como o site foi feito e o que a IA gerou.
- **Visual (2026-12-15):** identidade, estilo e telas recomeçam do zero, num arquivo novo do Penpot criado por ela. Continuam as regras: pouco texto, fugir do comum, começar pelo celular.
- **Contato:** e-mail profissional, LinkedIn e GitHub, sem formulário, telefone ou WhatsApp. O e-mail fica só no conteúdo do site.
- **Hospedagem:** Cloudflare, domínio `ivygabriel.com` (cerca de US$ 11 por ano), medição só de visitas. Português e inglês; o português é a reserva.
- **Publicar** é um PR da `main` para a `producao`, com a aprovação dela. Nenhuma sessão compra nem configura conta.
- **Depois da primeira publicação:** gráfico e contribuições do GitHub, filtros de projetos, tema claro e escuro.

Deixaram de valer: venda de serviços, conversa de orçamento, WhatsApp, aviso de privacidade, a identidade "Pista dupla", as telas de 2026-12-10 e o Astro. Os textos estão no histórico do Git.

Pendências (em aberto):
- **Da pessoa:**
  - Princípios de código, antes da T06 (issue #57). Ela pediu para não propor nada por enquanto; a Lead lembra quando a T05 terminar.
  - Arquivo novo do Penpot e referências visuais, antes da D1 (issue #50).
  - Conteúdo real, para a T18 (issue #69): projetos, experiência, certificações, habilidades, textos, PDFs do currículo, foto opcional, e-mail profissional e links. Nada disso entra no repositório antes da verificação de dados pessoais da T04 (issue #55).
  - Se quer um README curto, só de texto, antes da versão completa da T20 (seria exceção à regra do `CLAUDE.md`, que espera as telas).
  - Registrar o domínio e criar a conta na Cloudflare, com dois fatores e trava de transferência, antes da T19 (issue #70). A Lead recomendou registrar já, em 2026-12-16, porque o nome é público no repositório.
  - Portão de produção e ruleset da `producao`, criado antes da branch (issue #41; a #7 fecha junto), antes da T21 (issue #72).
  - Confirmar o ruleset da `main` e decidir o CODEOWNERS (issue #3).
- **Da Lead:** abrir a Builder da T01, que reaproveita o PR #44, em espera; caminhos que faltam na política (issue #43), na T05.

Aprendizados:
- O relatório de um subagente chega à sessão da Lead como prompt, e o hook já registrou como aprovação uma frase citada nele (PR #2). Em todo pedido a persona, proibir citar ou parafrasear a frase de aprovação, a do PR, a do plano e a da issue. O hook também registra a frase negada ou entre aspas: conferir a saída dele a cada aprovação. Correção do hook: Fase 9 (issue #3).
- O guarda local é trava contra engano, não fronteira de segurança; a proteção real é o ruleset da `main`.
- Editar o corpo do PR roda de novo o check de política: esperar `mergeStateStatus` CLEAN antes de integrar.
- Depois de um push, a lista de arquivos do PR demora alguns segundos: rodar o `skills-carregadas.mjs` da cópia do método só depois e conferir que a saída traz a tabela.
- Integrar sempre com `--author-email` e o endereço `noreply` do `git config user.email`, e conferir o autor depois.
- Uma meta que passa sem medir nada é o erro mais comum nas revisões: toda verificação precisa de controle positivo.
- Mudança de rumo da pessoa vale na hora: marcar os documentos antigos como suspensos no mesmo PR, para ninguém construir a partir deles.
- Penpot: o plugin cai quando o Mac dorme, quando a aba fica parada (cerca de 13 minutos) ou com chamadas grandes. Manter o Mac acordado com `caffeinate -t <segundos>`, pedir um estado por vez e testar a conexão com uma leitura mínima.
- A pasta temporária da sessão pode ser limpa de um dia para o outro: nada que importe fica só nela.

Tarefas integradas desde a troca de objetivo (PR · trilha · revisão · retrabalho):
- PR #45 · Básico · Lead · dois acréscimos pedidos pela pessoa (visual do zero e cinco itens) · requisitos.
- PR #46 · Básico · Lead · os princípios de código entraram e saíram a pedido dela · spec.
- PR #47 · Profundo · três personas · uma rodada de correções · metas.
- PR #48 · Profundo · três personas · um acréscimo com as regras da documentação · método 22.0.0.
- PR #49 · Básico · Lead · sem retrabalho · plano.

As tarefas até o PR #14 estão na versão de 2026-12-10 deste arquivo; as dos PRs #15 a #18 e #40, nos próprios PRs.

**Why:** a próxima sessão precisa saber o que a pessoa decidiu sem refazer a entrevista.
**How to apply:** ler antes de qualquer trabalho; atualizar ao fim de cada fase, numa branch.
