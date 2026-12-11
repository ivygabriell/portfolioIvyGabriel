---
name: portfolio-ivy-gabriel
description: estado, decisões e pendências do site pessoal de serviços de Ivy Gabriel
type: project
---

Estado (2026-12-10): projeto preparado com o método 18.0.0 (`/metodo:novo-projeto`), atualizado para o 20.0.0 no PR #2, para o 20.0.1 no PR #4 e para o 21.0.0 no PR #5. Repositório `github.com/ivygabriell/portfolioIvyGabriel`, branch principal `main`. Fase 0 concluída; Fase 2 em curso. Em 2026-12-09 a pessoa **trocou o posicionamento**: o site deixa de buscar emprego e passa a vender serviços. Requisitos reescritos e aprovados por ela no mesmo dia (`processo/requisitos.md`, PR #8). Em 2026-12-10 ela aprovou a identidade (Direção B) e todas as telas, registradas em `processo/telas/` (PR #14); o desenho está no Penpot, arquivo "Site Ivy Gabriel" (link na linha `Telas:` do `processo/DESENVOLVIMENTO.md`). Próximo portão: a spec (hospedagem, domínio, medição e stack), depois o `CONSTRAINTS.md` e o plano. Comandos de teste e build: ainda não definidos (dependem da stack, que sai na spec).

Trilha da entrega: **Profundo** (projeto novo), com as tarefas classificadas uma a uma no plano.

Quem é a pessoa e como trabalha:
- Responde em português, de forma curta. Confirma com respostas diretas ("sim", "pode seguir com o seu palpite").
- Prefere publicar logo e ir melhorando.
- 2026-12-06, na atualização 20.0.1, pediu que a Lead integrasse sem pedir a validação dela. Com o método 21.0.0, vale para todo PR fora da lista do aprovo (segurança, pagamentos, dados, contrato da API, publicação em produção, o que não se desfaz e as regras, que incluem esta memória): a Lead integra depois da revisão da trilha. Na lista, ou com outro gatilho (custo, spec, plano ou telas), a Lead deixa o trabalho pronto e pede a decisão dela numa mensagem curta.

Decisões da pessoa (posicionamento, 2026-12-09; substituem as da Fase 0, de 2026-11-28, que estão no histórico do Git):
- Objetivo: vender serviços de desenvolvimento. Foco em agregar valor e gerar autoridade; a venda vem como consequência. A busca por estágio ou júnior sai do site de vez.
- Público: donos e gestores de negócios pequenos e médios, não técnicos, que chegam por Instagram, WhatsApp ou indicação.
- Oferta: conforme a demanda do cliente, mostrada como catálogo de serviços; o formato se decide na interface. Sem preço no site.
- Prova de autoridade: projetos que a Ivy cria para compor o site (construídos à parte). Depoimentos e casos de cliente só quando forem reais; projeto próprio nunca aparece como de cliente.
- Conversão: uma conversa no formato dos assistentes de IA qualifica o cliente e envia o pedido pelo WhatsApp; o e-mail é a alternativa. O assistente de IA é construído fora deste projeto; aqui se constrói só a interface do chat, em modo roteirizado até a IA ficar pronta.
- Site pessoal, com o nome dela, não como estúdio. Português e inglês desde a primeira versão; o idioma padrão de reserva é o português.
- Contato: o e-mail profissional aparece em texto na seção de contato; o número de WhatsApp de trabalho nunca aparece em texto e fica fora do repositório (entra pela configuração da publicação).
- Aviso de privacidade curto (R-16): quem recebe os dados da conversa, para quê e como pedir exclusão.
- Domínio próprio entra (custo anual). A hospedagem volta a ser avaliada na spec, com os preços.
- Publicar logo e melhorar aos poucos. Serviços e projetos fáceis de trocar, sem painel. A stack do próprio site a Lead escolhe e leva à aprovação no plano.
- Sucesso: pedidos de orçamento recebidos por mês, contados por ela; o site mede, sem cookies, os cliques em enviar e onde o cliente desiste. Rápido no celular e acessível.

Decisões da pessoa (desenho, 2026-12-10; detalhes nas decisões 14 a 22 de `processo/requisitos.md` e no `processo/telas/design-system.md`):
- Referências visuais (issue #9): dylanbrouwer.com pela estrutura e pela clareza de venda, sem o enquadramento de web designer; landonorris.com pelas animações e pela energia de cor, com uma cor-assinatura própria. As duas combinadas num site só; substituem o Cuberto. Só inspiração: nada de marca, texto, imagem ou layout copiado.
- Posicionamento em engenharia de software, com serviços além de sites. Título "Software Engineer", igual nos dois idiomas.
- Identidade: Direção B ("Pista dupla"), com `noite.900` #111418, `giz.50` #F2F1EC, `turquesa.400` #14E0C0 (só no escuro; nunca sobre giz ou branco, 1,49:1) e `turquesa.700` #08705F (ação e link no claro); Unbounded 700 nos títulos e Instrument Sans no texto.
- Pouco texto e mídia forte: imagens, animações e vídeo no lugar de parágrafos.
- Seções, nesta ordem: topo, para quem eu trabalho, serviços, projetos, como eu trabalho, sobre mim, vamos conversar e rodapé.
- Serviços: sistemas sob medida; automação e integrações; aplicativos e sites; dados e IA.
- Mídia: vídeo no topo; imagem nos projetos e no "sobre mim".
- A conversa (R-06) se constrói como um chat com um assistente de IA, roteirizado por enquanto, com animações de abertura, fechamento, mensagens e "digitando".
- Fugir do comum: cada tela tem o seu "fora do comum" e o "padrão que evita"; a Builder segue o desenho à risca, dentro do `CONSTRAINTS.md` (CSP e cabeçalhos) e da acessibilidade, e pergunta à Lead em vez de simplificar o desenho ou afrouxar uma meta.
- Mobile-first: o desenho nasce em 360 px; o CSS, os testes e as metas começam pelo celular. O tablet (768) usa a composição do celular.
- A prévia do serviço que segue o cursor no desktop fica (decorativa, só com mouse, desligada com movimento reduzido).

Fora do escopo da primeira versão: tudo da busca por emprego (currículo, GitHub, experiência, certificações e habilidades como seções), blog e artigos, preço, o assistente de IA em si e a ligação da interface com ele (tarefa futura e Profunda), guardar conversas e CRM.

Pendências (em aberto):
- Issue #3: o ruleset "proteção da main" está ativo (conferido em 2026-12-10: só PR com merge, sem apagar a `main`, sem force push, os dois checks obrigatórios). Falta a pessoa confirmar o ruleset e decidir o CODEOWNERS sobre `.github/` e `processo/` (o check obrigatório roda o YAML do próprio PR e, sozinho, não protege os workflows); depois, fechar a issue.
- Material de conteúdo: a frase do topo, o vídeo do topo, a foto, as imagens dos projetos e os projetos prontos, os textos dos quatro serviços e o endereço do e-mail profissional. As telas usam textos `[exemplo]` até lá.
- O número de WhatsApp de trabalho (nunca o pessoal), que entra pela configuração da publicação, fora do repositório; o prazo de guarda dos dados e a forma de exclusão, para o aviso de privacidade (R-16).
- As perguntas do roteiro da conversa (R-06): as cinco propostas valem até a pessoa ajustar.
- Spec: escolher hospedagem e domínio (nome, registrador, preços), aprovados pela pessoa; nenhuma sessão compra nem configura conta. E a ferramenta de medição sem cookies (R-10), com custo.
- `CONSTRAINTS.md`: escrever com a pessoa, incluindo os cabeçalhos de segurança e a CSP listados no fim de `processo/requisitos.md`.
- Issue #7: garantir que nada vá para produção sem a pessoa (`merge_publica` e a área de deploy), decidir antes de publicar.
- Contrato entre a interface do chat e o assistente de IA: definido e aprovado antes da ligação; os requisitos mínimos estão no R-06 ("Para o contrato futuro com a IA").

Aprendizados:
- 2026-11-29, PR #2: o hook `registrar-aprovacao.mjs` registrou como aprovação da pessoa a frase de aprovação citada nos relatórios das personas, porque o relatório de um subagente chega à sessão da Lead como prompt (UserPromptSubmit). A Lead não usou essas aprovações e anulou o efeito com um commit novo (a aprovação vale por SHA). Ação: no pedido a cada persona, proibir citar a frase de aprovação; levar a correção do hook ao método na Fase 9.
- O guarda local é trava contra engano, não fronteira de segurança (auditoria do PR #2): a proteção real é a da `main` no GitHub.
- 2026-12-10, PR #10: com o ruleset ativo, editar o corpo do PR roda de novo o check "Política de integração", e o merge fica bloqueado até ele passar. Antes de integrar, esperar `mergeStateStatus` CLEAN.
- 2026-12-10, telas: o plugin do Penpot cai quando o Mac dorme, quando o navegador suspende a aba parada (cerca de 13 minutos) ou com chamadas grandes numa página pesada (85 objetos na página "Telas"). Manter o Mac acordado enquanto o Designer desenha (a Lead roda `caffeinate -t <segundos>`, com limite, e o encerra ao fim), pedir chamadas pequenas (uma seção ou um estado por vez) e conferir a conexão com uma leitura mínima antes de liberar o Designer.

Tarefas (issue · trilha · sessão · passagens · retrabalho · consumo):
- PR #1 · Básico · Lead · nenhuma · sem retrabalho · requisitos e memória.
- PR #2 · Profundo · Lead + code-reviewer, test-engineer, security-auditor · nenhuma · um commit a mais para anular aprovações falsas · atualização do método para 20.0.0.
- PR #4 · Profundo (área "regras" pelo `aprovacoes.json`, embora o diff seja só a versão e o SHA dos links) · Lead + code-reviewer, test-engineer, security-auditor · nenhuma · a Lead propôs Básico e corrigiu ao ler a política · atualização do método para 20.0.1.
- PR #5 · Profundo (regras, CI e política de integração) · Lead + code-reviewer, test-engineer, security-auditor · nenhuma · sem retrabalho · atualização do método para 21.0.0 e memória na área "regras".
- PR #8 · Profundo (memória, área "regras") · Lead + code-reviewer, test-engineer, security-auditor · nenhuma · R-06 reescrito duas vezes na conversa (formulário, depois chat) e uma rodada de correções depois das personas, com quatro decisões da pessoa · reposicionamento para venda: requisitos e memória.
- PRs #10 a #13 · Básico (`processo/requisitos.md`, fora da área "regras") · Lead · nenhuma · o título entrou como "Engenheiro de Software" no #10 e virou "Software Engineer" no #11 · título "Software Engineer", seções e mídia, "fugir do comum" e mobile-first nos requisitos.
- Issue #9 / PR #14 · Padrão na issue (sessão do Designer), Básico no PR (`processo/telas/`, documentação reversível) · Designer, verificação focada da Lead · várias quedas do plugin do Penpot, reconectado pela pessoa; uma interrupção da API · direções, identidade e 56 pranchetas no Penpot, 50 registradas depois da escolha de mídia.

**Why:** a próxima sessão precisa saber o que a pessoa decidiu sem refazer a entrevista.
**How to apply:** ler antes de qualquer trabalho; atualizar ao fim de cada fase, numa branch.
