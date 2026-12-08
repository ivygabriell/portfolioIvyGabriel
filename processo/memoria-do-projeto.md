---
name: portfolio-ivy-gabriel
description: estado, decisões e pendências do portfólio de dev de Ivy Gabriel
type: project
---

Estado (2026-12-07): projeto preparado com o método 18.0.0 (`/metodo:novo-projeto`), atualizado para o 20.0.0 no PR #2, para o 20.0.1 no PR #4 (só a versão e o SHA das skills do Addy nas referências) e para o 21.0.0 no PR #5 (o aprovo só para a lista do que é maior; linha "Sua aprovação:" e etiqueta em cada PR). Repositório `github.com/ivygabriell/portfolioIvyGabriel`, branch principal `main`; PR #1 (requisitos) integrado. Fase 0 concluída (entendimento confirmado pela pessoa). Fase 2 em curso: requisitos aprovados em 2026-11-28 (`processo/requisitos.md`); próximo portão: identidade visual com o Designer. Comandos de teste e build: ainda não definidos (dependem da stack, que sai na spec).

Trilha da entrega: **Profundo** (projeto novo), com as tarefas classificadas uma a uma no plano.

Quem é a pessoa e como trabalha:
- Responde em português, de forma curta. Confirma com respostas diretas ("sim", "pode seguir com o seu palpite").
- Prefere publicar logo e ir melhorando.
- 2026-12-06, na atualização 20.0.1, pediu que a Lead integrasse sem pedir a validação dela. Com o método 21.0.0, vale para todo PR fora da lista do aprovo (segurança, pagamentos, dados, contrato da API, publicação em produção, o que não se desfaz e as regras, que incluem esta memória): a Lead integra depois da revisão da trilha. Na lista, ou com outro gatilho (custo, spec, plano ou telas), a Lead deixa o trabalho pronto e pede a decisão dela numa mensagem curta.

Decisões da pessoa (Fase 0, 2026-11-28):
- Público: recrutadores e líderes técnicos que chegam pelo LinkedIn ou pelo currículo e decidem em ~30 segundos. A ação esperada é o convite para entrevista.
- Posicionamento: dev full stack com proficiência alta em IA, buscando estágio ou júnior.
- Provas disponíveis: dev freelancer, experiência CLT em suporte, certificações, alguns projetos (que ela vai trocar por projetos mais relevantes), 1521 contribuições no GitHub em 2026, sem open source.
- Publicar logo, com o que existe, e atualizar aos poucos. Projetos fáceis de trocar, sem painel administrativo.
- Português e inglês desde a primeira versão.
- Hospedagem na Vercel, no endereço gratuito; sem domínio próprio por enquanto; custo zero.
- A stack exibida no site ela define quando a seção for criada. A stack do próprio site a Lead escolhe pelo que melhor se adapta e leva à aprovação no plano.
- Sucesso: entrevistas ou contatos vindos do site; visitas e cliques medidos sem cookies; rápido no celular e acessível.

Fora do escopo da primeira versão: domínio próprio, blog, formulário de contato, recurso de IA no site ("pergunte sobre mim", ideia para avaliar depois), os projetos novos (construídos à parte).

Pendências (em aberto):
- ~~Aprovação dos requisitos~~: aprovados em 2026-11-28 (13 requisitos, R-01 a R-13). As 4 decisões em aberto foram respondidas em 2026-11-28: e-mail profissional definido (só no conteúdo do site), currículo em PDF entra, GitHub com gráfico de contribuições e últimas contribuições (R-09 e R-13), forma de apresentar o freelance fica para depois.
- R-09 e R-13 tocam segredo (token do GitHub) e republicação diária: tarefas Profundas.
- Proteção da `main` no GitHub (ruleset: só PR, sem force push, checks obrigatórios). Ainda não ativada; a auditoria do PR #2 mostrou que é a única barreira que nenhuma sessão local contorna.
- Material de conteúdo: lista de projetos, experiências, certificações.
- Designer: referências visuais da pessoa e formatos (celular e desktop), depois identidade e telas no Penpot.
- `processo/aprovacoes.json`: `merge_publica` deve virar `true` se a Vercel publicar a cada merge na `main`.
- Confirmar na documentação oficial se a medição de cliques (R-10) é gratuita na Vercel.

Aprendizados:
- 2026-11-29, PR #2: o hook `registrar-aprovacao.mjs` registrou como aprovação da pessoa a frase de aprovação citada nos relatórios das personas, porque o relatório de um subagente chega à sessão da Lead como prompt (UserPromptSubmit). A Lead não usou essas aprovações e anulou o efeito com um commit novo (a aprovação vale por SHA). Ação: no pedido a cada persona, proibir citar a frase de aprovação; levar a correção do hook ao método na Fase 9.
- O guarda local é trava contra engano, não fronteira de segurança (auditoria do PR #2): a proteção real é a da `main` no GitHub.

Tarefas (issue · trilha · sessão · passagens · retrabalho · consumo):
- PR #1 · Básico · Lead · nenhuma · sem retrabalho · requisitos e memória.
- PR #2 · Profundo · Lead + code-reviewer, test-engineer, security-auditor · nenhuma · um commit a mais para anular aprovações falsas · atualização do método para 20.0.0.
- PR #4 · Profundo (área "regras" pelo `aprovacoes.json`, embora o diff seja só a versão e o SHA dos links) · Lead + code-reviewer, test-engineer, security-auditor · nenhuma · a Lead propôs Básico e corrigiu ao ler a política · atualização do método para 20.0.1.
- PR #5 · Profundo (regras, CI e política de integração) · Lead + code-reviewer, test-engineer, security-auditor · nenhuma · sem retrabalho · atualização do método para 21.0.0 e memória na área "regras".

**Why:** a próxima sessão precisa saber o que a pessoa decidiu sem refazer a entrevista.
**How to apply:** ler antes de qualquer trabalho; atualizar ao fim de cada fase, numa branch.
