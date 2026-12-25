# Requisitos

Fase 2 do método. Escritos pela Lead com o guia do Product. **Situação: reescritos em 2026-12-15 para o posicionamento novo (ser contratada como dev), por pedido da pessoa; valem quando ela aprovar o PR desta versão.** As versões anteriores estão no histórico do Git: a primeira, também para contratação, aprovada em 2026-11-28 (PR #1), e a de venda de serviços, aprovada em 2026-12-09 (PR #8). A ordem abaixo é a de construção.

Quem usa o site: recrutadores e líderes técnicos que chegam pelo LinkedIn, pelo currículo ou por uma candidatura e decidem em cerca de 30 segundos se continuam. O site leva ao convite para entrevista, numa vaga de **dev full stack júnior, com Java e React, remota ou híbrida**. Quem mantém o site: a própria Ivy, que troca projetos, habilidades e textos com frequência.

**Honestidade acima de tudo.** O site só afirma o que a Ivy consegue sustentar numa entrevista. As habilidades são listadas por categoria, sem separar o que está em estudo (decisão da pessoa em 2026-12-20), e ela confirma que consegue falar de cada item. Nos projetos, o que ainda não existe continua marcado como "planejada" (R-03 e R-37). Essa regra vale para todo texto.

**Identidade nova (decisão da pessoa em 2026-12-24):** o site estreia com a página que ela aprovou inteira nesse dia, e não mais com a "Bancada". Mudam o R-03, o R-05, o R-06, o R-11, o R-19, o R-36, o R-37 e o R-38, e o R-39 (sons) sai desta versão. O texto anterior está no histórico do Git.

Metas de desempenho, acessibilidade e cabeçalhos de segurança ficam no `CONSTRAINTS.md`.

**Como ler os critérios:** cada critério é marcado `[auto]` (vira teste automático da Builder) ou `[manual: quem]` (verificação feita por alguém, com registro na issue). Os testes usam conteúdo de fixture, com e-mail falso.

| ID | Requisito | Valor | Esforço | Risco | Trilha | Prioridade |
|---|---|---|---|---|---|---|
| R-01 | Apresentação em 30 segundos | alto | P | baixo | Padrão | 1 |
| R-02 | Site em português e inglês | alto | M | médio | Padrão | 2 |
| R-04 | Atualizar o conteúdo por arquivo | alto | P | baixo | Padrão | 3 |
| R-03 | Projetos | alto | M | baixo | Padrão | 4 |
| R-11 | Habilidades por categoria | alto | P | médio | Padrão | 5 |
| R-05 | Experiência | alto | P | baixo | Padrão | 6 |
| R-06 | Contato | alto | P | médio | Padrão | 7 |
| R-12 | Currículo para baixar | alto | P | médio | Padrão | 8 |
| R-19 | Sobre mim: jeito de trabalhar, prêmio e certificações | alto | M | baixo | Padrão | 9 |
| R-36 | Movimento pela página | alto | M | médio | Padrão | 10 |
| R-37 | Ecossistema dos projetos | alto | M | médio | Padrão | 11 |
| R-38 | Bots e "Quem constrói" | alto | M | médio | Padrão | 12 |
| R-07 | Prévia do link e buscadores | médio | P | baixo | Padrão | 14 |
| R-30 | Página não encontrada | médio | P | baixo | Padrão | 15 |
| R-33 | Compatibilidade entre navegadores | médio | P | baixo | Padrão | 16 |
| R-15 | Domínio próprio | alto | P | médio | Profundo | 17 |
| R-10 | Medir visitas | médio | P | baixo | Profundo | 18 |

Depois de publicar: R-39 (sons), R-09 e R-13 (atividade no GitHub), filtros de projetos e tema claro e escuro. Retirados: R-14, R-16, R-17 e R-18. Os motivos estão no fim.

**Ordem da página:** topo (R-01) · projetos (R-03) · ecossistema (R-37) · quem constrói (R-38) · habilidades (R-11) · experiência (R-05) · sobre mim e certificações, em duas seções (R-19) · contato e rodapé (R-06). É uma página só, no celular e no desktop. O desenho que vale é o registrado em `processo/telas/`.

**Visual (2026-12-24):** nomes gigantes, círculos de cor, peças em 3D só onde fazem falta e bots redondos que acompanham o que se vê. Pouco texto e pouco gradiente. A "Bancada" (2026-12-19) e a "Pista dupla" (2026-12-10) ficam só como histórico.

**Regras que a Lead propõe manter no desenho novo (vêm de 2026-12-10 e não dependem da identidade):**
- Pouco texto: título curto e frases curtas em cada seção.
- Fugir do comum: o site não pode parecer feito a partir de um template. Evita grade de três cartões iguais, seções todas centralizadas e a estética genérica de IA. A Builder segue o desenho aprovado à risca e pergunta à Lead em vez de simplificar.
- Mobile-first: o desenho, os estilos e os testes começam em 360 px.
- O que não se quebra: contato e currículo visíveis e claros, leitura óbvia, WCAG 2.2 AA (teclado e `prefers-reduced-motion`) e desempenho no celular. Exceção decidida pela pessoa em 2026-12-20: o movimento dos bots não tem botão de pausa (critério 2.2.2; ver R-38).

**Stack do site (pedido da pessoa em 2026-12-15):** usar o que está no roadmap de estudos dela. A Lead propõe React com TypeScript, com as páginas geradas no build, e leva a escolha à aprovação na spec. Não há servidor próprio nesta versão, porque nenhum requisito precisa de um.

---

## R-01 · Apresentação em 30 segundos

- **Necessidade:** "preciso entender em segundos quem é essa pessoa, o que ela faz e para que vaga serve, para decidir se continuo lendo." Confirmada em 2026-11-28.
- **História:** como recrutador, quero ver logo no topo o nome, a área e o nível buscado, para decidir se a pessoa serve para a vaga.
- **Regras de negócio:**
  - O topo mostra o nome, o título profissional, o nível e a modalidade que a Ivy busca, uma frase curta (até 90 caracteres) e dois botões, currículo (R-12) e contato (R-06). No desktop (1280 × 720), tudo aparece sem rolar. No celular, a primeira tela traz o nome e o retrato, e o título, o nível, a frase e o currículo vêm logo abaixo; a modalidade não aparece no topo, e o contato fica no menu (escolha da pessoa em 2026-12-24, vendo as duas versões).
  - Links para o GitHub e o LinkedIn ficam no topo e no contato.
  - **Nicho financeiro** (pedido da pessoa em 2026-12-19): o topo deixa claro o foco em sistemas financeiros (pagamentos, análise de risco e banco), na frase ou numa linha curta ao lado do título. A frase diz foco e interesse, nunca experiência que ela não tem.
  - O menu leva a Projetos, Habilidades, Experiência, Sobre mim e Contato. As outras seções aparecem ao rolar. O link de uma seção vazia não aparece. O cabeçalho rola com a página.
  - Os textos vêm do conteúdo (R-04), nos dois idiomas.
- **Casos de erro:** link do GitHub ou do LinkedIn, ou PDF do currículo, ausente: o atalho some, e o resto continua.
- **Critérios de sucesso:**
  - [ ] `[auto]` No desktop, nome, título, nível, modalidade, frase e botões visíveis sem rolar; no celular, o nome e o retrato sem rolar, e o resto na ordem do desenho. Nos dois idiomas.
  - [ ] `[auto]` Sem um dos links no conteúdo, só aquele atalho some.
  - [ ] `[auto]` O menu leva a cada uma dessas cinco seções e não mostra seção vazia.
  - [ ] `[auto]` O foco em sistemas financeiros aparece no topo, nos dois tamanhos e nos dois idiomas; no desktop, sem rolar.
  - [ ] `[manual: pessoa]` Título e frase aprovados por ela, e sustentáveis numa entrevista.
- **Dependências:** R-02 e R-04.
- **Peso:** valor alto (decide os 30 segundos); esforço P; risco baixo.
- **Premissas:** título proposto "Full Stack Developer", igual nos dois idiomas, com "júnior · Java e React · remoto ou híbrido" ao lado. Substitui "Software Engineer".
- **Fora do escopo:** vídeo de apresentação.

## R-02 · Site em português e inglês

- **Necessidade:** "quero que recrutadores do Brasil e de fora leiam o site no idioma deles." Confirmado em 2026-11-28 e mantido em 2026-12-09.
- **História:** como recrutador, quero ler o site no meu idioma e trocar de idioma com um clique, para avaliar o perfil sem tradutor.
- **Regras de negócio:**
  - Cada idioma tem endereço próprio, `/pt` e `/en`, para o link compartilhado abrir no idioma certo e os buscadores indexarem os dois. O `<html lang>` é `pt-BR` ou `en`.
  - Na raiz, o site abre no idioma do navegador: português quando o primeiro idioma preferido do navegador é qualquer variante de português (`pt`, `pt-BR`, `pt-PT`), inglês nos demais casos. Sem JavaScript e sem detecção possível, a raiz mostra links para os dois idiomas.
  - O idioma padrão de reserva é o **português** (decisão da pessoa em 2026-12-09): um endereço de idioma inexistente (por exemplo `/es`) leva a `/pt`.
  - Todo redirecionamento vai para um caminho fixo (`/pt` ou `/en`, mais uma seção conhecida), nunca para um destino montado a partir do endereço pedido.
  - O seletor de idioma fica no cabeçalho e no rodapé e mantém a pessoa na mesma seção ao trocar. As âncoras das seções são iguais nos dois idiomas.
  - Todo texto, inclusive o dos projetos, da experiência, das habilidades e das certificações, existe nos dois idiomas. Nomes próprios e de tecnologias não se traduzem.
- **Casos de erro:**
  - Tradução faltando num item de conteúdo, em qualquer dos dois idiomas: o build falha e diz qual arquivo e qual campo faltam.
  - Endereço de idioma inexistente: a pessoa vai para `/pt`, sem erro.
  - Endereço malicioso (por exemplo `//evil.com` ou `/\evil.com`): a pessoa fica no próprio site.
- **Critérios de sucesso:**
  - [ ] `[auto]` Em `/en` não aparece nenhum texto do conteúdo e do dicionário em português (no texto visível e em `aria-label`, `alt` e `title`), e vice-versa, exceto os campos marcados como não traduzíveis.
  - [ ] `[auto]` Um navegador com `pt-BR` ou `pt-PT` como primeiro idioma vai da raiz para `/pt`; um com `en-US` ou `fr-FR` vai para `/en`.
  - [ ] `[auto]` Um item de conteúdo sem um dos idiomas faz o build falhar com a mensagem do arquivo e do campo.
  - [ ] `[auto]` `/es` leva a `/pt`; `//evil.com` e `/\evil.com` não saem do site.
  - [ ] `[auto]` Em `/pt#projetos`, trocar o idioma leva a `/en#projetos`, com a seção na tela.
- **Dependências:** nenhuma. Se os redirecionamentos ficam na hospedagem ou no site, decide a spec; isso define se o teste roda local ou contra uma prévia.
- **Telas:** seletor de idioma no cabeçalho e no rodapé.
- **Peso:** valor alto (restrição da pessoa); esforço M (estrutura de rotas e de conteúdo); risco médio (o custo de manter dois idiomas cai sobre cada atualização, por isso a regra de build).
- **Premissas:** que a pessoa vai escrever ela mesma o texto em inglês, ou revisar o que a Lead propuser.
- **Prioridade proposta:** 2. Fazer cedo, porque mudar a estrutura de idiomas depois custa caro.
- **Fora do escopo:** terceiro idioma, tradução automática e lembrar a escolha de idioma entre visitas.

## R-04 · Atualizar o conteúdo por arquivo

- **Necessidade:** "preciso trocar projetos e habilidades com frequência, sem mexer no código das telas." Confirmada.
- **História:** como dona do site, quero acrescentar, editar ou remover um item mexendo num único arquivo, para manter o portfólio atualizado em minutos.
- **Regras de negócio:**
  - Cada projeto, experiência, habilidade e certificação tem um identificador único e os textos dos dois idiomas no mesmo arquivo. O mesmo mecanismo vale para o topo, o "sobre mim" e o contato.
  - Mudar o conteúdo não exige tocar em nenhum componente.
  - A validação faz o build falhar, citando o arquivo e o campo, quando há: campo obrigatório faltando; link que não começa com `https://`; data fora de `AAAA-MM` ou fim antes do início; e-mail malformado; ou referência a um identificador que não existe.
  - Sem e-mail no conteúdo, o build falha: o site não vai ao ar sem forma de contato.
- **Critérios de sucesso:**
  - [ ] `[auto]` Um item novo aparece depois de acrescentar um arquivo e gerar o build; removê-lo tira o item.
  - [ ] `[auto]` Cada regra da validação, com uma fixture, faz o build falhar com a mensagem que cita o arquivo e o campo.
  - [ ] `[manual: pessoa]` Seguindo só o guia do repositório, ela acrescentou um projeto e mudou uma habilidade de estado.
- **Dependências:** nenhuma.
- **Peso:** valor alto (o conteúdo muda a cada entrega dos estudos); esforço P; risco baixo.
- **Fora do escopo:** painel administrativo, banco de dados e CMS.

## R-03 · Projetos

- **Necessidade:** "preciso ver provas de que a pessoa entrega." Confirmada em 2026-11-28.
- **História:** como líder técnico, quero ver em cada projeto o problema, o que a pessoa fez, a stack e os links, para julgar a capacidade dela.
- **Regras de negócio:**
  - Cada projeto mostra o nome, o estado, um resumo de uma frase (até 90 caracteres), as tecnologias, uma ilustração e os links do código e da demonstração, quando existirem (desenho aprovado em 2026-12-24). O problema, a decisão técnica e o aprendizado saem da página nesta versão; ficam para o README de cada projeto.
  - Os nomes ficam em lista, grandes. O projeto que se vê ganha cor, e o bot da seção veste a mesma cor. O resumo, o estado e os links de todos os projetos continuam alcançáveis por teclado, toque e leitor de tela.
  - **Campos que podem faltar:** nome, estado e resumo são obrigatórios. Tecnologias, ilustração, links e data de início são opcionais: o que falta some, sem rótulo vazio nem texto inventado.
  - Cada projeto tem um estado visível: `em início`, `em construção`, `concluído` ou `arquivado`. Sem repositório público, o projeto diz "código em breve". Sem demonstração, o link dela não aparece.
  - O projeto não traz uma linha sobre código gerado com IA (decisão da pessoa em 2026-12-24). O fluxo com IA aparece em "Quem constrói" (R-38), e o `README.md` diz o que a IA gerou neste site.
  - **Nicho financeiro:** a abertura da seção diz quantos projetos formam um sistema financeiro, com a contagem tirada do conteúdo, e cita o método quando ele é uma parada do Ecossistema, como na página aprovada em 2026-12-24. Sem projeto dessa área, a frase some. Os projetos dessa área vêm primeiro entre os destaques.
  - As tecnologias de cada projeto são só as que ele usa de fato, ou as que a Ivy estuda marcadas como "planejada". Nada de tecnologia de exemplo que ela não use, como o Kafka da prévia de 2026-12-19.
  - Destaques primeiro; depois, do mais recente ao mais antigo, com desempate pelo título. Projeto sem data de início vem depois dos que têm.
  - Trabalho de freelance só cita o nome do cliente com o registro da autorização (data e forma); sem ele, o build falha.
- **Casos de erro:** sem repositório, "código em breve" entra no lugar do link. Sem projetos, a seção e o item do menu somem.
- **Critérios de sucesso:**
  - [ ] `[auto]` Cada projeto mostra os campos que tem, nos dois idiomas, na ordem definida; sem um campo opcional, só ele some; sem um obrigatório, o build falha.
  - [ ] `[auto]` O estado aparece em cada projeto; sem repositório, "código em breve" substitui o link; sem demonstração, só o link dela some; sem projetos, a seção e o item do menu somem.
  - [ ] `[auto]` Nome de cliente sem autorização registrada faz o build falhar.
  - [ ] `[manual: pessoa]` Ela consegue explicar, sem consulta, cada afirmação de cada projeto.
- **Dependências:** R-02 e R-04.
- **Peso:** valor alto (é a prova principal); esforço M; risco baixo.
- **Premissas:** a primeira versão sai com os projetos que ela já tem; os do roadmap entram quando ficarem prontos, e são construídos fora deste trabalho.
- **Fora do escopo:** página de detalhe por projeto, filtros e busca (ver "Depois de publicar").

## R-11 · Habilidades por categoria

- **Necessidade:** "quero comparar rápido a stack da pessoa com a da vaga." Em 2026-12-20, a pessoa trocou as listas "usei em projeto" e "estudando agora" por categorias, sem esses rótulos.
- **História:** como recrutador, quero ver as habilidades agrupadas por categoria, para comparar com a vaga em poucos segundos.
- **Regras de negócio:**
  - As categorias, os itens e a ordem são os que a pessoa define no conteúdo (R-04).
  - Nenhum item leva rótulo de "estudando", "usei em projeto" ou nível. Também não há barras, porcentagens nem notas.
  - A pessoa confirma que sustenta cada item numa entrevista antes de ele ir ao ar. O estado real de cada projeto continua no R-03.
  - A seção abre montada: todos os itens à vista, agrupados por categoria e legíveis, em texto de verdade. Nenhum depende de abrir, passar o mouse ou esperar a animação (decisão da pessoa em 2026-12-24).
  - Um botão bagunça as peças, que caem e se empilham na caixa, e o mesmo botão monta tudo de novo.
  - Escolher uma categoria destaca os itens dela, e o bot pula para o botão escolhido, na cor da categoria.
- **Casos de erro:** categoria vazia: só ela some. Sem nenhuma habilidade: a seção e o item do menu somem.
- **Critérios de sucesso:**
  - [ ] `[auto]` As categorias e os itens aparecem na ordem do conteúdo, nos dois idiomas, montados e legíveis ao abrir, também sem JavaScript.
  - [ ] `[auto]` Bagunçar, montar e escolher uma categoria funcionam com mouse, toque e teclado; arrastar uma peça nunca é o único jeito de fazer algo.
  - [ ] `[auto]` O mesmo item duas vezes na mesma categoria faz o build falhar.
  - [ ] `[auto]` Uma categoria vazia some sem deixar buraco; sem nenhuma, somem a seção e o item do menu.
  - [ ] `[manual: pessoa]` Antes da publicação, ela confere a lista e consegue falar de cada item numa entrevista.
- **Dependências:** R-04.
- **Peso:** valor alto (é como o recrutador filtra); esforço P; risco médio (sem os rótulos, quem lê entende que ela domina tudo o que está na lista).
- **Premissas:** a pessoa define o conteúdo.
- **Fora do escopo:** ligação automática com o painel do roadmap, cujo progresso fica só no navegador dela; ligação de cada item com um projeto.

## R-05 · Experiência

- **Necessidade:** "preciso ver se a pessoa já trabalhou de verdade." Aceita em 2026-11-28.
- **História:** como recrutador, quero ver a experiência como dev freelancer e em suporte, para avaliar a vivência profissional.
- **Regras de negócio:**
  - Cada experiência mostra o papel, o vínculo (freelance ou CLT, quando ela quiser dizer), o período e de 1 a 4 itens curtos sobre o que faz.
  - A experiência em suporte mostra o que serve para desenvolvimento, como diagnóstico, contato com usuários e conhecimento de sistemas.
  - A de desenvolvimento vem antes da de suporte; dentro de cada grupo, da mais recente à mais antiga.
  - Nome de empresa ou cliente só entra quando a pessoa confirmar que pode.
  - A falta dos dados completos não trava a publicação (decisão da pessoa em 2026-12-20). Até ela mandar os trabalhos, a seção vai ao ar com um texto provisório, só com o que ela já confirmou: experiência em suporte e como dev freelancer. Ele não inventa período, vínculo, empresa nem resultado, e por isso não é conteúdo de exemplo. Ela troca o texto depois, num arquivo só (R-04).
  - O período e o vínculo são opcionais: sem data de início ou sem vínculo, só aquele dado some, e o registro não deixa buraco.
  - As experiências são portas lado a lado (no celular, uma sobre a outra). A porta que se olha cresce e mostra os itens; escolher a outra troca (desenho aprovado em 2026-12-24). A rolagem não fica presa.
- **Casos de erro:** sem JavaScript, todas as portas aparecem abertas; com movimento reduzido, a troca é direta, sem animação. Com início e sem fim, aparece "desde março de 2026" ("since March 2026"); sem início e marcada como atual, "atual" ("current"), como na página aprovada em 2026-12-24.
- **Critérios de sucesso:**
  - [ ] `[auto]` Papel, vínculo, período e descrição aparecem nos dois idiomas, na ordem definida.
  - [ ] `[auto]` Com início e sem fim, aparece "desde" e o início; sem início e atual, "atual". Nos dois idiomas.
  - [ ] `[auto]` Sem data de início e sem a marca de atual, o período some; sem vínculo, só ele some. Papel e descrição continuam.
  - [ ] `[auto]` Cada porta abre com mouse, toque e teclado, e o leitor de tela lê todas as experiências; sem JavaScript, todas estão abertas.
- **Dependências:** R-02 e R-04.
- **Peso:** valor alto; esforço P; risco baixo.
- **Fora do escopo:** linha do tempo completa; o currículo (R-12) tem o resto.

## R-06 · Contato

- **Necessidade:** "quando gosto do perfil, preciso falar com a pessoa sem esforço." Confirmada em 2026-11-28.
- **História:** como recrutador, quero achar o contato em qualquer ponto da página, para convidar a pessoa para uma entrevista.
- **Regras de negócio:**
  - A seção traz o e-mail profissional em texto, com link `mailto:` e "copiar e-mail", o LinkedIn e o GitHub.
  - O e-mail fica só no arquivo de conteúdo. Nenhum telefone aparece nas páginas do site; ele existe só dentro do PDF do currículo (R-12; decisão da pessoa em 2026-12-23).
  - Não há formulário nem conversa: o site não recebe nem guarda dados de quem visita.
  - O rodapé traz o nome e o título, o contato rápido (e-mail, LinkedIn e GitHub), o seletor de idioma e "Voltar ao topo". Não diz como o site foi feito nem as tecnologias dele; isso fica no README.
  - No desenho aprovado em 2026-12-24, a seção inteira é o rosto de um bot, e a cor segue a opção escolhida. No rodapé, o bot é o botão "Voltar ao topo": ele decola e sobe com a página.
- **Casos de erro:** navegador sem permissão de copiar: o e-mail fica selecionável, com a mensagem "copie manualmente". Sem JavaScript, os links funcionam.
- **Critérios de sucesso:**
  - [ ] `[auto]` E-mail, LinkedIn e GitHub têm o destino certo, também sem JavaScript.
  - [ ] `[auto]` "Copiar e-mail" copia e confirma com uma mensagem visível e anunciada a leitores de tela; sem permissão, mostra a alternativa.
  - [ ] `[auto]` "Voltar ao topo" leva a rolagem e o foco ao topo, também sem JavaScript; com movimento reduzido, vai direto.
- **Dependências:** R-02 e R-04.
- **Peso:** valor alto (é a conversão); esforço P; risco médio (o e-mail público recebe spam).
- **Fora do escopo:** formulário, agendamento e WhatsApp.

## R-12 · Currículo para baixar

- **Necessidade:** "o processo seletivo pede o currículo em PDF." Confirmada em 2026-11-28.
- **História:** como recrutador, quero baixar o currículo no idioma da página, para anexar ao processo seletivo.
- **Regras de negócio:**
  - Um botão no topo e outro no contato baixam o PDF do idioma da página.
  - O PDF pode trazer **um** número de telefone, o mesmo no `pt.pdf` e no `en.pdf`, escrito com o DDD no texto da página, como `(DD) 9NNNN-NNNN`, `DD 9NNNN-NNNN`, `+55 (DD) 9NNNN-NNNN` ou `+55 DD 9NNNN-NNNN` (decisão da pessoa em 2026-12-23, depois de avisada de que o repositório é público, que o histórico não se apaga e que robôs copiam esse dado). O número não vai em link (`tel:`, `wa.me`), metadado, comentário nem campo de formulário.
  - O PDF não traz endereço nem documento, porque fica público.
  - O PDF fica só em `public/curriculo/`. Um PDF ou um link simbólico em outro lugar de `public/` faz o build falhar.
- **Casos de erro:** PDF de um idioma ausente: o botão não aparece nesse idioma.
- **Critérios de sucesso:**
  - [ ] `[auto]` O botão baixa o PDF do idioma certo; sem o arquivo, não aparece.
  - [ ] `[auto]` No texto extraído dos dois PDFs há no máximo um número de telefone, o mesmo nos dois; dois números diferentes falham. O telefone em outra parte do PDF, em outro PDF, no site ou no repositório falha.
  - [ ] `[auto]` CPF, e-mail fora da lista e link de telefone no PDF falham.
  - [ ] `[auto]` Um PDF ou um link simbólico em `public/` fora de `curriculo/` faz o build e a verificação falharem.
  - [ ] `[manual: pessoa]` Ela conferiu o texto e os dados do PDF antes da publicação.
- **Dependências:** R-02.
- **Peso:** valor alto (faz parte da candidatura); esforço P; risco médio (dado pessoal dentro do PDF).
- **Premissas:** a pessoa fornece os PDFs.
- **Fora do escopo:** gerar o PDF a partir do site.

## R-19 · Sobre mim: jeito de trabalhar, prêmio e certificações

- **Necessidade:** "quero saber quem é a pessoa, como ela trabalha e como aprende." Refeito a pedido da pessoa em 2026-12-20.
- **História:** como recrutador, quero conhecer a pessoa, o que ela já conquistou e a formação complementar, para avaliar o potencial.
- **Regras de negócio:**
  - São duas seções: Sobre mim, com o texto, o crachá e o prêmio, e Certificações.
  - Esta parte não tem foto. O retrato fica no topo.
  - Um texto curto (até 400 caracteres) diz quem ela é, com as palavras dela.
  - As soft skills aparecem como itens de um crachá pendurado, que balança e pode ser puxado. Puxar é só enfeite.
  - O prêmio aparece em destaque: colocação, evento, duração, valor e link para a publicação dela. O nome do time não aparece.
  - As certificações mostram o emissor, o total de horas e os temas, em fitas por grupo, que os bots desenrolam. Todos os temas ficam em texto. Só entra curso concluído.
  - O crachá, a medalha e as fitas são só desenho: o leitor de tela lê listas, e não controles.
- **Casos de erro:** sem soft skills, sem prêmio ou sem certificações, só aquela parte some. Prêmio sem link: o link some, e o resto fica.
- **Critérios de sucesso:**
  - [ ] `[auto]` Texto, soft skills, prêmio e certificações aparecem nos dois idiomas, também sem JavaScript; sem uma das partes, só ela some.
  - [ ] `[auto]` O link do prêmio leva à publicação, sem parâmetros de rastreamento.
  - [ ] `[auto]` Nenhum elemento decorativo do crachá ou das fitas recebe foco ou é anunciado como controle.
- **Dependências:** R-02 e R-04.
- **Peso:** valor alto (mostra resultado e jeito de trabalhar); esforço M; risco baixo.
- **Fora do escopo:** biografia longa.

## R-36 · Movimento pela página

- **Necessidade:** "quero um site interativo (...)". Pedido da pessoa em 2026-12-17; refeito com a página aprovada em 2026-12-24. As peças técnicas que se ligavam de seção em seção saem.
- **História:** como recrutador, quero que a página reaja a mim enquanto desço, para lembrar deste portfólio.
- **Regras de negócio:**
  - Cada seção tem um movimento próprio, o do desenho registrado em `processo/telas/`. A cor do bot acompanha o que se vê.
  - Nenhum texto, link ou botão espera uma animação para aparecer ou funcionar. O topo continua cumprindo o R-01.
  - A rolagem é a do navegador: o site não pula, não muda a velocidade nem bloqueia. No Ecossistema (R-37), a cena fica na tela enquanto se rola, e rolar sempre avança.
  - O que se mexe para quando sai da tela.
  - As animações abaixo do topo só carregam quando quem visita chega perto delas.
- **Casos de erro:** sem JavaScript ou com movimento reduzido, cada seção aparece no estado parado do desenho, com todo o conteúdo.
- **Critérios de sucesso:**
  - [ ] `[auto]` Com `prefers-reduced-motion` ou sem JavaScript, nada se move sozinho e todo o conteúdo está visível.
  - [ ] `[auto]` A posição da rolagem só muda por ação de quem visita.
  - [ ] `[auto]` Fora da tela, nenhuma animação continua rodando.
  - [ ] `[auto]` As metas do `CONSTRAINTS.md` passam sem mudança, inclusive os 100 KB de JavaScript na abertura.
  - [ ] `[manual: pessoa]` No próprio celular e no computador, a rolagem é fluida.
- **Dependências:** as telas.
- **Peso:** valor alto (é o que diferencia o site); esforço M; risco médio (desempenho no celular e excesso de movimento).
- **Fora do escopo:** 3D com câmera livre e jogo.

## R-37 · Ecossistema dos projetos

- **Necessidade:** "apresentar o ecossistema dos projetos." Pedido da pessoa em 2026-12-24, no lugar da simulação de pagamento.
- **História:** como líder técnico, quero ver o papel de cada projeto e como eles se encaixam, para entender o raciocínio de sistema.
- **Regras de negócio:**
  - Rolar a página leva de um projeto ao outro: o **IvyPay** recebe o pagamento, o **IvyRisk** analisa o risco, o **IvyBanking** movimenta a conta, e o **IvyAIDevelopment** é o método de construção. Cada parada tem o nome e uma frase.
  - A seção diz que a ligação entre os projetos é **planejada**, enquanto o conteúdo marcar assim. O estado real de cada projeto está no R-03.
  - Os projetos, a ordem e as frases vêm do conteúdo (R-04).
  - A frase do IvyAIDevelopment só vai ao ar quando a pessoa confirmar que já é verdade.
- **Casos de erro:** com menos de dois projetos no caminho, a seção some. Sem JavaScript ou com movimento reduzido, as paradas aparecem em lista, na ordem.
- **Critérios de sucesso:**
  - [ ] `[auto]` Todas as paradas aparecem na ordem do conteúdo, nos dois idiomas, e o leitor de tela lê a lista inteira.
  - [ ] `[auto]` "Planejada" aparece enquanto o conteúdo marcar a ligação assim.
  - [ ] `[auto]` Rolar para baixo e para cima percorre as paradas nos dois sentidos, sem prender a rolagem; quem usa teclado consegue passar pela seção.
  - [ ] `[manual: pessoa]` Ela explica o caminho inteiro sem consulta.
- **Dependências:** R-03, R-04 e R-36.
- **Peso:** valor alto (mostra raciocínio de sistema); esforço M; risco médio (parecer que os projetos já estão integrados).
- **Fora do escopo:** simular um pagamento e chamar os projetos de verdade.

## R-38 · Bots e "Quem constrói"

- **Necessidade:** "quero a IA visível, com bots pelo site." Pedido da pessoa em 2026-12-17; refeito com a página aprovada em 2026-12-24.
- **História:** como líder técnico, quero ver como a Ivy trabalha com agentes de IA, para entender que quem decide é ela.
- **Regras de negócio:**
  - São quatro bots: Lead, Designer, Builder e Revisão. São redondos, só com os olhos, sem falas nem símbolos.
  - Em "Quem constrói", as letras do título caem, e os quatro bots consertam em ordem. Ao lado fica a mensagem de que ela está se adaptando ao fluxo de desenvolvimento com IA, e que quem decide é ela. Cada bot tem o nome e o que faz, em texto. Um botão derruba as letras de novo.
  - Nas outras seções, um bot acompanha o que se vê, na cor da peça.
  - Os olhos acompanham o ponteiro. No toque, olham para o último ponto tocado; no teclado, para o elemento com foco.
  - Os bots nunca cobrem texto, link ou botão. O leitor de tela não os anuncia, a não ser quando o bot é o botão.
  - O site não dá a entender que há uma IA respondendo ao vivo.
  - Não há botão de pausa (decisão da pessoa em 2026-12-20, mantida em 2026-12-24). Isso deixa de cumprir o critério 2.2.2 da WCAG, e o site registra a exceção. O ajuste "reduzir movimento" do aparelho continua valendo.
- **Casos de erro:** com movimento reduzido ou sem JavaScript, os bots aparecem parados, olhando para a frente, e o título "Quem constrói" aparece inteiro.
- **Critérios de sucesso:**
  - [ ] `[auto]` O título é lido inteiro pelo leitor de tela em qualquer momento da animação.
  - [ ] `[auto]` O botão que derruba as letras funciona com mouse, toque e teclado.
  - [ ] `[auto]` Com movimento reduzido, nenhum bot se move sozinho, inclusive os olhos.
  - [ ] `[auto]` Os olhos seguem o mouse, o último toque e o foco do teclado.
  - [ ] `[auto]` Nos três tamanhos de tela, nenhum bot parado cobre um controle ou um texto.
- **Dependências:** R-04 e R-36.
- **Peso:** valor alto (mostra a IA no trabalho dela); esforço M; risco médio (distrair do contato e do currículo).
- **Fora do escopo desta versão:** conversa ao vivo com uma IA. Exige servidor, chave secreta, custo por uso e proteção contra abuso.

## R-07 · Prévia do link e buscadores

- **Necessidade:** "quando o link aparece no LinkedIn ou numa mensagem, ele precisa parecer profissional." Ligada ao canal confirmado em 2026-11-28.
- **História:** como recrutador que recebeu o link, quero ver o nome, a vaga buscada e uma imagem na prévia, para reconhecer o portfólio antes de abrir.
- **Regras de negócio:**
  - Cada idioma tem título, descrição e imagem de prévia próprios (Open Graph e Twitter Card), com URLs absolutas montadas a partir do endereço do site na configuração (muda com o R-15).
  - A imagem tem 1200 × 630 e até 300 KB, porque o WhatsApp costuma não mostrar imagens grandes.
  - A página tem título e descrição para buscadores nos dois idiomas, e os dois idiomas se declaram como alternativos um do outro, com `x-default`.
  - O site tem um mapa (`sitemap.xml`) com as páginas dos dois idiomas, um `robots.txt` que aponta para ele e dados estruturados de pessoa (`Person`, do schema.org) com nome, título, GitHub e LinkedIn. O e-mail não entra nos dados estruturados. As prévias continuam fora dos buscadores.
- **Casos de erro:** imagem de prévia ausente: a prévia sai só com título e descrição, sem imagem quebrada.
- **Critérios de sucesso:**
  - [ ] `[auto]` O HTML gerado de `/pt` e `/en` tem `og:title`, `og:description`, `og:image` (URL absoluta `https`), `og:locale` e `twitter:card` certos; a imagem existe, mede 1200 × 630 e tem até 300 KB.
  - [ ] `[auto]` As duas páginas declaram uma à outra (e `x-default`) com URLs absolutas.
  - [ ] `[auto]` Sem imagem no conteúdo, não há `og:image`.
  - [ ] `[auto]` O mapa lista as páginas dos dois idiomas com URLs absolutas, o `robots.txt` aponta para ele, e os dados estruturados são JSON válido, batem com o conteúdo e não trazem o e-mail.
  - [ ] `[manual: Lead]` Depois da publicação no domínio próprio, um validador de Open Graph e o inspetor de publicações do LinkedIn mostram a prévia certa.
- **Dependências:** R-02; a conferência manual depende do R-15.
- **Telas:** imagem de prévia, nos dois idiomas.
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** nenhuma.
- **Prioridade proposta:** 10, barato e visto antes de qualquer clique.
- **Fora do escopo:** estratégia de SEO além do básico.

## R-30 · Página não encontrada

- **Necessidade:** "abri um link antigo ou errado e quero chegar ao portfólio mesmo assim." Incluída pela pessoa em 2026-12-15.
- **História:** como recrutador que abriu um endereço errado, quero uma página que explique isso e me leve ao portfólio, para não desistir.
- **Regras de negócio:**
  - Um endereço que não existe responde com o código 404 e uma página na identidade do site, com uma frase curta e um link para o início.
  - Dentro de `/en`, a página aparece em inglês; nos demais endereços, em português, com o link para a outra língua. A regra de `/es` do R-02 continua valendo.
  - A página não entra nos buscadores.
- **Critérios de sucesso:**
  - [ ] `[auto]` `/pt/nao-existe` e `/en/does-not-exist` respondem 404, cada um no seu idioma, e o link leva ao início daquele idioma, também sem JavaScript.
  - [ ] `[auto]` A página tem `noindex` e não está no mapa do site.
- **Dependências:** R-02.
- **Telas:** página não encontrada, no celular e no desktop.
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** a hospedagem permite uma página 404 por idioma. Confirmar na documentação oficial, na spec.
- **Fora do escopo:** busca e sugestão de páginas parecidas.

## R-33 · Compatibilidade entre navegadores

- **Necessidade:** "o site precisa funcionar no navegador que eu uso, no trabalho ou no celular." Incluída pela pessoa em 2026-12-15.
- **História:** como recrutador, quero abrir o site em qualquer navegador atual e ter a mesma experiência, para avaliar o perfil sem obstáculo.
- **Regras de negócio:**
  - Navegadores atendidos: as duas últimas versões principais de Chrome, Edge, Firefox e Safari, no computador, e de Chrome no Android e Safari no iPhone.
  - Conteúdo, menu, troca de idioma, currículo e contato funcionam em todos. Uma animação pode ser mais simples num navegador, sem esconder informação.
  - Em navegador mais antigo, o texto e os links continuam legíveis.
- **Critérios de sucesso:**
  - [ ] `[auto]` Os testes de tela passam nos três motores (Chromium, Firefox e WebKit), no celular, no tablet e no desktop.
  - [ ] `[manual: pessoa]` Antes da publicação, ela conferiu o site no próprio celular e no próprio computador; a Lead registra os aparelhos e navegadores na issue.
- **Dependências:** os requisitos com interface.
- **Telas:** sem tela própria.
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** o WebKit dos testes é parecido com o Safari, mas não igual; por isso existe a conferência manual. Sem um iPhone à mão, a Lead usa o simulador.
- **Fora do escopo:** Internet Explorer e navegadores dentro de aplicativos, salvo a conferência do link aberto pelo LinkedIn no celular.

## R-15 · Domínio próprio

- **Necessidade:** "um endereço próprio passa mais confiança a quem vai me contratar." Decisão da pessoa em 2026-12-09; o domínio `ivygabriel.com` e a Cloudflare foram escolhidos na spec, em 2026-12-11.
- **História:** como recrutador, quero acessar o site por um endereço com o nome da Ivy, para reconhecer que é profissional.
- **Regras de negócio:**
  - O site responde no domínio próprio, com HTTPS. O endereço com e sem `www` e o endereço gratuito da hospedagem, se existir, levam ao endereço principal, mantendo o caminho.
  - O domínio tem custo anual. A pessoa registra o domínio na conta dela; nenhuma sessão compra nem configura conta.
  - Segurança da conta e do DNS: autenticação em dois fatores no registrador e na hospedagem; trava de transferência e renovação automática; privacidade dos dados do titular, quando o registro permitir; nenhum registro DNS apontando para serviço desligado; como o domínio não terá e-mail, SPF `v=spf1 -all`, DMARC `p=reject` e MX nulo, para ninguém mandar e-mail em nome dele.
  - HSTS só depois de o HTTPS estar estável; *preload* só com decisão explícita da pessoa.
  - A configuração no painel do registrador e da hospedagem fica fora do repositório (fora dos hooks e do CI) e passa pelo portão da pessoa.
- **Casos de erro:** certificado ainda não emitido: o site continua no endereço gratuito até o domínio estar pronto (sequência da publicação, no checklist de lançamento).
- **Critérios de sucesso:**
  - [ ] `[manual: Lead, depois do deploy]` `https://<domínio>` responde com certificado válido; `www.<domínio>/en` e `<endereço gratuito>/en` respondem 301 ou 308 para `https://<domínio>/en`.
  - [ ] `[manual: pessoa]` Dois fatores, trava de transferência e renovação automática ativos; SPF, DMARC e MX nulo publicados (conferidos com uma consulta de DNS pela Lead).
- **Dependências:** a escolha da hospedagem (spec).
- **Telas:** sem interface.
- **Peso:** valor alto (confiança); esforço P; risco médio (custo recorrente, conta e DNS). **Trilha Profundo**, com a aprovação da pessoa.
- **Premissas:** nenhuma.
- **Prioridade proposta:** 13, quando o site estiver pronto para ir ao ar.
- **Fora do escopo:** e-mail no domínio próprio (pode vir depois, e aí SPF, DMARC e MX mudam).

## R-10 · Medir visitas

- **Necessidade:** "preciso saber se o site está sendo visto." Decisão da pessoa em 2026-12-11: medir só as visitas, com uma ferramenta gratuita.
- **História:** como dona do site, quero ver quantas visitas o site teve, por página e por idioma, para comparar com as candidaturas que faço.
- **Regras de negócio:**
  - A ferramenta é o Cloudflare Web Analytics: gratuito, sem cookies e sem dados pessoais de quem visita.
  - O script entra só na produção, por um arquivo externo, com o domínio dele na CSP.
  - Nenhum evento de clique é enviado.
- **Casos de erro:** com o script bloqueado ou com erro, o site funciona igual.
- **Critérios de sucesso:**
  - [ ] `[auto]` O script aparece só no build de produção, nunca em linha, e o site funciona com ele bloqueado.
  - [ ] `[auto]` Nenhuma requisição vai a outro destino além do próprio site e da medição, e nenhum cookie é criado.
  - [ ] `[manual: pessoa]` As visitas aparecem no painel em até 24 horas.
- **Dependências:** a publicação (R-15).
- **Peso:** valor médio; esforço P; risco baixo. **Trilha Profundo:** script de terceiro.
- **Premissas:** funcionamento com os Workers a confirmar na documentação oficial.
- **Prioridade proposta:** 14.
- **Fora do escopo:** cliques, mapa de calor e gravação de sessão.

---

## Objetivo, sinais e métricas

- **Objetivo:** conseguir entrevistas para dev full stack júnior, com Java e React, remoto ou híbrido.
- **Sinais:** recrutadores citam o site ou um projeto; pelo menos uma entrevista vem de uma candidatura com o link.
- **Métricas:** entrevistas por mês, contadas pela Ivy. De apoio: visitas por página e por idioma (R-10).

## Depois de publicar

- **R-39 Sons:** o desenho aprovado em 2026-12-24 não tem som, e a pessoa aceitou deixá-lo para depois da estreia. O texto completo está na versão de 2026-12-23.
- **R-09 Gráfico de contribuições e R-13 Últimas contribuições no GitHub:** a pessoa pediu os dois em 2026-11-28. Exigem uma chave do GitHub guardada como segredo e republicação diária, duas áreas sensíveis. A proposta é publicar sem eles, com o link do GitHub visível, e acrescentá-los numa tarefa própria, Profunda. O texto completo está na versão de 2026-11-28.
- **Filtros de projetos por tecnologia ou categoria:** com 2 a 6 projetos, atrapalham mais do que ajudam. Reavaliar por volta de 10.
- **Tema claro e escuro:** a pessoa pediu e desistiu em 2026-12-20; o site sai só no tema claro. As cores do código usam tokens semânticos, para o segundo tema entrar sem refazer o site.

## Avaliados e não incluídos em 2026-12-15

- **Formulário de contato, proteção contra spam, aviso de cookies e página de privacidade:** vêm juntos, porque o formulário coleta dados pessoais e pede um serviço para recebê-los. O contato é por e-mail e LinkedIn, e o site não usa cookies. Se o formulário entrar um dia, os quatro voltam.

## Retirados em 2026-12-15

- **R-14 Serviços, R-17 Para quem eu trabalho e R-18 Como eu trabalho:** falavam com clientes, não com recrutadores.
- **Conversa de orçamento (o antigo R-06) e envio pelo WhatsApp:** o contato passa a ser e-mail, LinkedIn e GitHub. Saem também o número de WhatsApp, a configuração `WHATSAPP_NUMERO` e o contrato futuro com a IA.
- **R-16 Aviso de privacidade:** existia por causa dos dados coletados na conversa. O site deixa de coletar dados, e a medição não usa cookies. Se um formulário entrar, o aviso volta.

## Para a spec e o `CONSTRAINTS.md`

- Continuam valendo: CSP restrita, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`, HSTS (R-15) e redirecionamentos só para caminhos fixos (R-02).
- Saem ou mudam no `CONSTRAINTS.md`, com a aprovação da pessoa: as linhas sobre a conversa e o WhatsApp, e as que citam o Astro.
- Entram no `CONSTRAINTS.md`: o tablet (768) nos testes de tela e os três motores de navegador (R-33).
- Para o R-36 ao R-38, a spec diz como animar sem biblioteca nova e como dividir em ilhas. Nenhuma meta é afrouxada: se um efeito não couber, muda o efeito.
- O `script` de dados estruturados (R-07) precisa conviver com a meta "Nada em linha" e com a CSP. A spec resolve isso sem afrouxar a regra para código executável; se não der, a decisão vai à pessoa.
- As linhas de segredo, telefone e e-mail fora da lista continuam, e passam a cobrir os PDFs (R-12), com a exceção do telefone no texto do currículo (decisão da pessoa em 2026-12-23).

## Decisões da pessoa

**2026-12-24 (identidade nova):** ela aprovou a página inteira e decidiu estrear com ela, em vez da Bancada:
1. **Seções:** projetos em letreiro, ecossistema em viagem pela rolagem, "Quem constrói" com as letras que caem, habilidades em caixa, experiência em duas portas, crachá no Sobre mim, certificações em fitas, contato como rosto e rodapé com a decolagem.
2. **Habilidades abrem montadas**, e bagunçar vira a ação do botão (R-11).
3. **Sem sons na estreia** (R-39).
4. **Bots sem botão de pausa**, parados para quem usa "reduzir movimento" (R-38).
5. **Topo no celular como na página aprovada**, com o retrato antes do texto e do currículo (R-01).
6. **Telas que faltavam aprovadas:** menu aberto, 404, imagem de prévia do link, tablet e estados. Os projetos ficam sem a linha sobre IA (R-03).

**2026-12-23 (telefone no currículo):** o currículo em PDF é publicado com o telefone dela. A alternativa, um PDF sem o telefone, foi oferecida e recusada. A exceção é só essa: o texto do `pt.pdf` e do `en.pdf` (R-12), e continua barrado em todo o resto (R-06).

**2026-12-20 (escolha das variações):** entre duas variações por ponto, ela escolheu:
1. **Quem constrói:** linha de montagem, só com os bots interagindo e nada sobre o método (R-38). A lista visível de passos do pagamento sai (R-37).
2. **Habilidades:** bancada de módulos, com as categorias dela e sem "estudando" nem "usei em projeto" (R-11). Substitui a separação em duas listas, de 2026-12-15.
3. **Experiência:** rolo de logs, que imprime conforme a rolagem (R-05 e R-36).
4. **Sobre mim:** crachá, com soft skills, prêmio e certificações, sem foto nesta parte e sem o nome do time (R-19).
5. **Rodapé:** fim da linha, com "Voltar ao topo" e sem dizer como o site foi feito (R-06).
6. **Experiência provisória:** a seção pode ir ao ar antes dos dados completos, e ela ajusta depois (R-05).
7. **Ajustes finais:** avatar maior no topo; sem botão de pausa, com os bots sempre em movimento, mesmo deixando de cumprir o critério 2.2.2 da WCAG (R-38); sons sempre ligados e suaves, sem botão (R-39). No mesmo dia ela pediu e depois tirou o tema claro e escuro, que volta para "Depois de publicar".

**2026-12-19 (telas e nicho):**
1. **Prévia das telas aprovada:** topo e projetos nos três tamanhos, com o trilho na margem direita, os projetos em linhas com "Detalhes" e os links externos na mesma aba, com a seta ↗.
2. **Sem Kafka:** a tecnologia sai do exemplo do IvyPay.
3. **Nicho financeiro:** o site reforça a área financeira como nicho (R-01 e R-03), com foco e interesse e sem afirmar experiência que ela não tem.

**2026-12-19 (peças técnicas):**
1. **Peças visuais:** mais ícones e linguagem não verbal, com ícones próprios no estilo da identidade, e não os logos oficiais.
2. **Olhos que seguem o mouse:** os olhos dos bots acompanham o ponteiro (R-38).
3. **Peças mais reais e visuais:** as peças do sistema são componentes técnicos (R-36): React + TypeScript, Java + Spring Boot, PostgreSQL, Docker e CI, requisição e resposta, fila de eventos, autenticação, cache e logs. O pagamento fictício passa por elas (R-37).
4. **Referências:** do OpenBot, os bots adaptados à identidade dela; do Elias, as cores e o nome gigante com o avatar; do Orbit, algo que complemente; do javii.es, só o nível de animação. Primeiro a identidade, depois as telas.

**2026-12-17 (site interativo):**
1. **A ideia:** as áreas de um sistema que se conectam aos poucos, com as seções se completando na rolagem (R-36).
2. **IA visível:** bots que caminham e constroem, e respondem a quem interage (R-38). A conversa ao vivo com uma IA fica fora desta versão, por proposta da Lead.
3. **Projetos ligados:** IvyPay, IvyRisk, IvyBanking e IvyAIDevelopment conversam entre si (R-37).
4. **Sons** (R-39), desligados no início por proposta da Lead. Em 2026-12-19 ela pediu mais efeitos: rolagem e seções, bots, projetos conversando e cliques, só efeitos curtos, sem som de fundo.
5. **O perfil no GitHub é só um exemplo** da ideia, e não a base do visual. A decisão 5 de 2026-12-15 continua: a identidade é nova.

**2026-12-15 (pivô para contratação):**
1. **Objetivo:** portfólio para ser contratada como dev. Substitui a venda de serviços.
2. **Vaga:** dev full stack júnior, Java e React, remoto ou híbrido. A Lead leu o alvo no roadmap de estudos que ela enviou; a aprovação deste PR confirma.
3. **Stacks:** o site usa as tecnologias que ela estuda e vai seguir estudando.
4. **Foco:** só este portfólio. Os projetos do roadmap são construídos fora deste trabalho.
5. **Visual, estilo e telas do zero**, num arquivo novo do Penpot criado por ela.
6. **Cinco acréscimos**, de uma lista de 16 que ela trouxe: página não encontrada (R-30), navegadores (R-33), aprendizados e estado dos projetos (R-03) e mapa do site com dados estruturados (R-07).

**Continuam valendo:**
- 2026-11-28: e-mail profissional só no conteúdo do site; currículo em PDF fornecido por ela.
- 2026-12-09: domínio próprio; português como idioma padrão de reserva; sem painel administrativo; e-mail em texto com "copiar e-mail".
- 2026-12-10: pouco texto, fugir do comum e mobile-first.
- 2026-12-11: Cloudflare, domínio `ivygabriel.com` e medição só de visitas.

**Deixam de valer:** as decisões sobre clientes, serviços, conversa, WhatsApp e aviso de privacidade (2026-12-09 e 2026-12-10), a identidade da Direção B, as referências visuais e as telas (2026-12-10), o título "Software Engineer" (a confirmar neste PR) e a stack Astro (2026-12-11). O texto delas está na versão anterior deste arquivo.
