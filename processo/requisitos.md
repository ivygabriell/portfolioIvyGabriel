# Requisitos

Fase 2 do método. Escritos pela Lead com o guia do Product. **Situação: reescritos em 2026-12-09 para o posicionamento novo (vender serviços), a partir da declaração de intenção confirmada pela pessoa no mesmo dia, e aprovados por ela em 2026-12-09 (lista, pesos e ordem), na sessão da Lead.** A versão anterior, voltada a conseguir entrevistas, foi aprovada em 2026-11-28 e está no histórico do Git (PR #1). A ordem abaixo é a de construção; a ordem e o desenho das seções na página são do Designer, com aprovação da pessoa.

Quem usa o site: donos e gestores de negócios pequenos e médios, não técnicos, que chegam por Instagram, WhatsApp ou indicação. O site constrói a autoridade da Ivy como quem resolve problemas de negócio com software e, com isso, leva ao pedido de orçamento. Quem mantém o site: a própria Ivy, que acrescenta serviços e projetos com frequência.

Metas de desempenho e acessibilidade não são requisitos: vão para o `CONSTRAINTS.md`, que a Lead escreve com a pessoa na Fase 2.

| ID | Requisito | Valor | Esforço | Risco | Prioridade proposta |
|---|---|---|---|---|---|
| R-01 | Apresentação: quem é e que problema resolve | alto | P | baixo | 1 |
| R-02 | Site em português e inglês | alto | M | médio | 2 |
| R-04 | Cadastrar ou trocar serviços e projetos por arquivo | alto | P | baixo | 3 |
| R-14 | Vitrine de serviços | alto | M | baixo | 4 |
| R-06 | Conversa de orçamento (interface de chat) | alto | M | médio | 5 |
| R-03 | Projetos como prova | alto | M | baixo | 6 |
| R-07 | Prévia ao compartilhar o link | médio | P | baixo | 7 |
| R-15 | Domínio próprio | alto | P | médio | 8 |
| R-10 | Medir visitas e pedidos de orçamento | médio | P | médio | 9 |

Retirados com a mudança de posicionamento: R-05, R-08, R-09, R-11, R-12 e R-13 (ver o fim do documento).

**Telas:** todos os requisitos ficam numa página única, com uma seção cada, nas versões celular e desktop, salvo se o Designer propuser outra organização e a pessoa aprovar. O desenho é do Designer e entra em `processo/telas/` depois de aprovado.

---

## R-01 · Apresentação: quem é e que problema resolve

- **Necessidade:** "preciso entender logo se essa pessoa resolve o meu tipo de problema e como falar com ela." Da entrevista de 2026-12-09 (confirmado).
- **História:** como dono ou gestor de um negócio, quero ver logo no topo quem é a Ivy, que tipo de problema ela resolve e como pedir um orçamento, para decidir se continuo lendo.
- **Regras de negócio:**
  - O topo mostra o nome, uma frase sobre o que a Ivy resolve para negócios, escrita para quem não é técnico (resultado, não tecnologia), e o botão de pedir orçamento, que abre a conversa do R-06, sem precisar rolar a página, no celular (360 × 640) e no desktop (1280 × 720).
  - O topo leva também à vitrine de serviços (R-14) e aos projetos (R-03).
  - O texto do topo vem do arquivo de conteúdo (R-04), nos dois idiomas.
- **Casos de erro:** link do WhatsApp ausente no conteúdo: o botão leva ao e-mail; sem os dois, o build falha, porque o site não pode ir ao ar sem forma de contato.
- **Critérios de sucesso:**
  - [ ] Nome, frase do que resolve e botão de orçamento visíveis sem rolar, em 360 × 640 e em 1280 × 720.
  - [ ] O botão de orçamento abre a conversa do R-06.
  - [ ] A frase do topo não usa nome de tecnologia.
- **Dependências:** R-02 e R-04 (podem nascer juntos na primeira tarefa).
- **Telas:** página inicial, seção de apresentação.
- **Peso:** valor alto (é o que o cliente vê primeiro); esforço P; risco baixo.
- **Premissas:** nenhuma. A pessoa confirmou em 2026-12-09 que o site é pessoal: ela aparece com o próprio nome, não como estúdio.
- **Prioridade proposta:** 1.
- **Fora do escopo:** vídeo de apresentação.

## R-02 · Site em português e inglês

- **Necessidade:** "quero atender clientes do Brasil e de fora." Confirmado na entrevista de 2026-12-09 (a pessoa manteve os dois idiomas).
- **História:** como cliente, quero ler o site no meu idioma e trocar de idioma com um clique, para entender o que a Ivy oferece sem tradutor.
- **Regras de negócio:**
  - Cada idioma tem endereço próprio (por exemplo `/pt` e `/en`), para o link compartilhado abrir no idioma certo e os buscadores indexarem os dois.
  - Na primeira visita ao endereço raiz, o site abre no idioma do navegador: português quando o navegador está em português, inglês nos demais casos.
  - O seletor de idioma aparece em toda a página e mantém a pessoa na mesma seção ao trocar.
  - Todo texto, inclusive o dos serviços e dos projetos, existe nos dois idiomas. A conversa e a mensagem do WhatsApp (R-06) seguem o idioma da página. Nomes próprios e de tecnologias não se traduzem.
- **Casos de erro:**
  - Tradução faltando num item de conteúdo: o build falha e diz qual arquivo e qual campo faltam. O site nunca vai ao ar com um texto num idioma só.
  - Endereço de idioma inexistente (por exemplo `/es`): a pessoa cai na página do idioma padrão, sem erro.
- **Critérios de sucesso:**
  - [ ] `/pt` e `/en` mostram todo o conteúdo no idioma respectivo, sem nenhum texto do outro idioma.
  - [ ] Um navegador em `pt-BR` que abre a raiz vai para `/pt`; um em `en-US` ou `fr-FR` vai para `/en`.
  - [ ] Um item de conteúdo sem a versão em inglês faz o build falhar com a mensagem do arquivo e do campo.
  - [ ] `/es` redireciona para o idioma padrão.
- **Dependências:** nenhuma.
- **Telas:** seletor de idioma na página inicial.
- **Peso:** valor alto (restrição da pessoa); esforço M (estrutura de rotas e de conteúdo); risco médio (o custo de manter dois idiomas cai sobre cada atualização, por isso a regra de build).
- **Premissas:** que a pessoa vai escrever ela mesma o texto em inglês, ou revisar o que a Lead propuser.
- **Prioridade proposta:** 2. Fazer cedo, porque mudar a estrutura de idiomas depois custa caro.
- **Fora do escopo:** terceiro idioma e tradução automática.

## R-04 · Cadastrar ou trocar serviços e projetos por arquivo

- **Necessidade:** "preciso acrescentar projetos e ajustar serviços com frequência, sem mexer no código das telas." Confirmado (publicar logo e ir melhorando; sem painel).
- **História:** como dona do site, quero acrescentar, editar ou remover um serviço ou um projeto mexendo num único arquivo de conteúdo, para manter o site atualizado em minutos.
- **Regras de negócio:**
  - Cada serviço e cada projeto é um arquivo de conteúdo, com os campos do R-14 ou do R-03 nos dois idiomas, no mesmo arquivo.
  - Acrescentar, editar ou remover um item não exige tocar em nenhum componente.
  - O formato tem uma validação: campo obrigatório faltando, data inválida ou link malformado faz o build falhar com a mensagem do arquivo e do campo.
  - O mesmo mecanismo vale para os textos do topo (R-01) e para os dados de contato (R-06).
- **Casos de erro:** arquivo com campo obrigatório faltando, link sem `https://` ou data fora do formato: o build falha e diz o quê e onde.
- **Critérios de sucesso:**
  - [ ] Um projeto ou serviço novo aparece no site depois de acrescentar um arquivo e publicar, sem alterar outro arquivo.
  - [ ] Remover o arquivo remove o item do site.
  - [ ] Campo obrigatório faltando ou link inválido faz o build falhar com mensagem que cita o arquivo e o campo.
  - [ ] Um guia curto no repositório explica como acrescentar um serviço e um projeto.
- **Dependências:** nenhuma (é a base de R-01, R-03, R-06 e R-14).
- **Telas:** sem interface.
- **Peso:** valor alto (é o que permite publicar logo e ir melhorando); esforço P; risco baixo.
- **Premissas:** que editar um arquivo no repositório é simples o bastante para a pessoa. Confirmar na primeira troca real.
- **Prioridade proposta:** 3, construído junto com o primeiro requisito que mostra conteúdo.
- **Fora do escopo:** painel administrativo, banco de dados e CMS externo.

## R-14 · Vitrine de serviços

- **Necessidade:** "preciso me reconhecer em algum serviço para saber que a Ivy resolve o meu problema." Da entrevista de 2026-12-09: a pessoa escolheu apresentar os serviços como catálogo (opção B), com o formato a definir na interface.
- **História:** como dono ou gestor de um negócio, quero ver os serviços que a Ivy oferece, cada um com o que é, para quem serve e um exemplo, para achar o que preciso e pedir orçamento daquele serviço.
- **Regras de negócio:**
  - Cada serviço mostra o nome, o que é (1 ou 2 frases, sem jargão), para quem serve (o tipo de negócio ou de problema) e um exemplo, de preferência um projeto do R-03.
  - Cada serviço tem o próprio botão de pedir orçamento, que abre a conversa do R-06 com aquele serviço já escolhido.
  - Os serviços seguem a ordem definida no conteúdo.
  - A primeira versão mostra de 3 a 6 serviços. Quais são, a pessoa define no conteúdo; o projeto aceita qualquer serviço, conforme a demanda do cliente.
  - O formato visual da vitrine é do Designer, com aprovação da pessoa.
- **Casos de erro:**
  - Serviço sem exemplo: aparece sem o exemplo, e o resto continua.
  - Nenhum serviço cadastrado: a seção e o item do menu somem, e o build avisa (não falha).
- **Critérios de sucesso:**
  - [ ] Cada serviço mostra nome, o que é, para quem serve e o exemplo, quando houver, nos dois idiomas.
  - [ ] O botão de cada serviço abre a conversa do R-06 com aquele serviço já escolhido.
  - [ ] A ordem segue a do conteúdo.
  - [ ] Sem serviços, a seção e o item do menu não aparecem.
- **Dependências:** R-04, R-02 e R-06.
- **Telas:** página inicial, vitrine de serviços (com e sem exemplo).
- **Peso:** valor alto (é onde o cliente se reconhece); esforço M; risco baixo.
- **Premissas:** nenhuma. Sem preço publicado, confirmado pela pessoa em 2026-12-09: o valor sai da conversa.
- **Prioridade proposta:** 4.
- **Fora do escopo:** preço, pacotes, página própria por serviço e loja.

## R-06 · Conversa de orçamento (interface de chat)

- **Necessidade:** "quando gosto do que vi, quero pedir um orçamento sem esforço", e, do lado da Ivy, "quero receber o pedido já filtrado, sabendo o que o cliente precisa." Confirmado em 2026-12-09: a qualificação inicial do cliente acontece numa conversa, no formato dos assistentes de IA de hoje. O assistente de IA é construído fora deste projeto; aqui se constrói a interface da conversa, que funciona em modo roteirizado até a IA ficar pronta.
- **História:** como cliente, quero conversar com o site como converso com um assistente de IA, respondendo poucas perguntas, e mandar o pedido pronto pelo WhatsApp, para começar sem ter de explicar tudo do zero. Como Ivy, quero receber cada pedido com o serviço, o tipo de negócio, a necessidade e o prazo, para priorizar e responder rápido.
- **Regras de negócio:**
  - **Interface de chat:** mensagens em balões (do assistente e do cliente), indicador de "digitando", campo de texto com botão de enviar, sugestões de resposta em botões (chips) quando a pergunta tem opções, rolagem automática até a última mensagem e um jeito de recomeçar a conversa. O visual segue a identidade do site, não copia marca, nome nem layout de outro produto.
  - **Modo roteirizado (primeira versão):** o assistente faz, uma por vez, as perguntas propostas (a confirmar com a pessoa):
    1. Qual serviço interessa (chips com os serviços do R-14, mais "ainda não sei").
    2. O tipo e o porte do negócio (chips curtos, mais "outro").
    3. O que precisa resolver (texto livre, curto).
    4. Para quando (chips de prazo).
    5. O nome de quem está pedindo.
  - No fim, o assistente mostra o resumo e um botão que abre o WhatsApp da Ivy (link `wa.me`) com a mensagem montada a partir das respostas, no idioma da página. O cliente revisa e envia pelo próprio WhatsApp. Uma alternativa envia o mesmo resumo por e-mail (`mailto:` com assunto e corpo prontos), e o e-mail profissional definido em 2026-11-28 aparece com o botão "copiar e-mail".
  - **Motor trocável:** a interface conversa com um "motor da conversa" atrás de uma fronteira única. Na primeira versão o motor é o roteiro, que roda no navegador. A IA, quando pronta, entra como outro motor, sem mudar a interface nem o caminho até o WhatsApp. O contrato entre a interface e a IA é definido e aprovado antes da ligação.
  - **No modo roteirizado, nada sai do navegador:** sem servidor, sem banco e sem tratamento de dados pessoais pelo site. O texto livre entra na mensagem codificado para URL e aparece no balão como texto, nunca como HTML.
  - A conversa abre pelo botão de orçamento do topo (R-01), pelo botão de cada serviço (R-14), com o serviço já escolhido, e pela seção de contato no fim da página.
  - O número de WhatsApp aparece só como destino do botão, nunca em texto na página, e fica só no arquivo de conteúdo do site, não nos documentos do processo. O mesmo vale para o e-mail.
  - Acessibilidade: a conversa funciona só com o teclado; as mensagens novas são anunciadas a leitores de tela; os chips são botões com rótulo; o foco volta ao campo de texto depois de cada envio.
- **Casos de erro:**
  - Resposta vazia num passo obrigatório: o assistente pede de novo, sem perder o que já foi respondido.
  - Texto livre longo demais: o campo limita o tamanho (por exemplo 500 caracteres) e mostra quantos restam.
  - Celular sem WhatsApp instalado ou computador: o link abre o WhatsApp Web ou a página do WhatsApp, e a alternativa por e-mail continua visível.
  - JavaScript desligado: aparecem os links diretos do WhatsApp e do e-mail, sem a conversa.
  - Navegador sem permissão de área de transferência: o botão "copiar" mostra o e-mail selecionável e a mensagem "copie manualmente".
  - (Para a ligação futura com a IA) motor indisponível ou lento: a interface cai para o roteiro, e o cliente não fica sem caminho até o WhatsApp.
- **Critérios de sucesso:**
  - [ ] A conversa abre pelos três pontos (topo, serviço e contato); pelo serviço, a primeira resposta já vem preenchida.
  - [ ] A interface mostra balões, indicador de "digitando", chips de sugestão, campo de texto e recomeçar, no celular (360 px) e no desktop.
  - [ ] Ao terminar o roteiro, o WhatsApp abre com a mensagem contendo serviço, tipo de negócio, necessidade, prazo e nome, no idioma da página.
  - [ ] No modo roteirizado, nenhuma requisição de rede leva as respostas a um servidor.
  - [ ] Trocar o motor da conversa não exige mudar os componentes da interface (provado por um teste com um motor falso).
  - [ ] A conversa inteira pode ser feita só com o teclado, e um leitor de tela anuncia cada mensagem nova.
  - [ ] O número não aparece em texto em nenhuma parte da página.
- **Dependências:** R-02, R-04 e R-14 (a lista de serviços).
- **Telas:** botão de orçamento (topo, serviço e contato); a conversa (abertura, pergunta com chips, pergunta com texto livre, "digitando", erro, resumo final); seção de contato com o e-mail e os estados copiado e erro ao copiar.
- **Peso:** valor alto (é a conversão e a filtragem do cliente); esforço M; risco médio (número e e-mail públicos recebem spam; o texto livre é entrada não confiável, mas no modo roteirizado fica só no navegador).
- **Premissas:** que a Ivy usa um número de WhatsApp para o trabalho; as perguntas e as opções são as propostas acima até a pessoa ajustar; o assistente de IA é construído e hospedado fora deste projeto.
- **Prioridade proposta:** 5.
- **Fora do escopo:** o assistente de IA em si (modelo, prompt, servidor), a ligação da interface com ele (tarefa futura e Profunda: contrato da API, dados pessoais e entrada não confiável chegando a um servidor, com o aprovo da pessoa), guardar conversas, CRM, agendamento e atendimento humano em tempo real.

## R-03 · Projetos como prova

- **Necessidade:** "preciso ver que a Ivy já resolveu problemas parecidos com o meu." Confirmado em 2026-12-09: hoje a autoridade vem dos projetos que a Ivy cria para compor o site.
- **História:** como dono ou gestor de um negócio, quero ver projetos com o problema que resolvem, o que foi feito e o resultado, para confiar que a Ivy entrega.
- **Regras de negócio:**
  - Cada projeto mostra título, o problema de negócio que resolve (até 2 frases, sem jargão), o que foi feito, o resultado ou o ganho esperado, uma imagem e o link para ver funcionando, quando existir. As tecnologias aparecem em segundo plano.
  - Cada projeto diz com clareza o que é: projeto próprio, criado pela Ivy para demonstrar o serviço, ou trabalho feito para um cliente. Projeto próprio nunca aparece como se fosse de cliente.
  - Resultado de cliente (número, depoimento, nome) só entra quando for real e com a autorização do cliente.
  - Projetos marcados como destaque aparecem primeiro; os demais, do mais recente ao mais antigo.
  - A primeira versão mostra de 2 a 6 projetos.
- **Casos de erro:**
  - Projeto sem link de demonstração: aparece sem o botão.
  - Nenhum projeto cadastrado: a seção e o item do menu somem, sem título vazio.
- **Critérios de sucesso:**
  - [ ] Cada projeto mostra título, problema, o que foi feito, resultado, imagem e o tipo (próprio ou de cliente), nos dois idiomas.
  - [ ] Nenhum projeto próprio aparece rotulado como de cliente.
  - [ ] A ordem é: destaques primeiro, depois do mais recente ao mais antigo.
  - [ ] Sem projetos, a seção e o item do menu não aparecem.
- **Dependências:** R-04 e R-02.
- **Telas:** página inicial, seção de projetos (próprio e de cliente, com e sem demonstração).
- **Peso:** valor alto (é a prova principal); esforço M; risco baixo.
- **Premissas:** que a primeira versão sai com os projetos que a Ivy tiver prontos; os novos são construídos à parte e entram pelo R-04.
- **Prioridade proposta:** 6.
- **Fora do escopo:** página de detalhe por projeto (estudo de caso longo), filtros e busca. Ficam para uma versão futura.

## R-07 · Prévia ao compartilhar o link

- **Necessidade:** "quando o link aparece no WhatsApp ou no Instagram, ele precisa parecer profissional." Ligada aos canais confirmados em 2026-12-09.
- **História:** como cliente que recebeu o link, quero ver o nome, o que a Ivy faz e uma imagem na prévia, para confiar antes de abrir.
- **Regras de negócio:**
  - Cada idioma tem título, descrição e imagem de prévia próprios (Open Graph e Twitter Card).
  - A página tem título e descrição para buscadores nos dois idiomas, e os dois idiomas se declaram como alternativos um do outro.
- **Casos de erro:** imagem de prévia ausente: a prévia sai só com título e descrição, sem imagem quebrada.
- **Critérios de sucesso:**
  - [ ] Um validador de Open Graph mostra título, descrição e imagem corretos para `/pt` e para `/en`.
  - [ ] A prévia aparece certa ao colar o link numa conversa do WhatsApp.
  - [ ] As duas páginas declaram uma à outra como versão em outro idioma.
- **Dependências:** R-02.
- **Telas:** imagem de prévia (1200 × 630), nos dois idiomas.
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** nenhuma.
- **Prioridade proposta:** 7, barato e visto antes de qualquer clique.
- **Fora do escopo:** estratégia de SEO além do básico (SEO local pode entrar numa versão futura).

## R-15 · Domínio próprio

- **Necessidade:** "um endereço próprio passa mais confiança a quem vai me contratar." Decisão da pessoa em 2026-12-09.
- **História:** como cliente, quero acessar o site por um endereço com o nome da Ivy, para reconhecer que é profissional.
- **Regras de negócio:**
  - O site responde no domínio próprio, com HTTPS.
  - O endereço com e sem `www` leva ao mesmo endereço principal.
  - O endereço gratuito da hospedagem, se existir, redireciona para o domínio próprio.
  - O domínio tem custo anual. O nome, o registrador e a hospedagem são escolhidos na spec, com os preços, e aprovados pela pessoa.
- **Casos de erro:** certificado HTTPS ainda não emitido: o site continua no endereço gratuito até o domínio estar pronto, sem página de erro.
- **Critérios de sucesso:**
  - [ ] O domínio abre o site com HTTPS válido.
  - [ ] Com e sem `www`, e pelo endereço gratuito, a pessoa chega ao endereço principal.
- **Dependências:** a escolha da hospedagem (spec).
- **Telas:** sem interface.
- **Peso:** valor alto (confiança); esforço P; risco médio (custo recorrente, configuração de conta e de DNS, área sensível de publicação: tarefa Profunda, com aprovação da pessoa).
- **Premissas:** que a pessoa registra o domínio na conta dela. A Lead e as sessões não fazem compras.
- **Prioridade proposta:** 8, quando o site estiver pronto para ir ao ar.
- **Fora do escopo:** e-mail no domínio próprio (pode vir depois).

## R-10 · Medir visitas e pedidos de orçamento

- **Necessidade:** "preciso saber se o site traz pedidos de orçamento." Confirmado em 2026-12-09: o sucesso são os pedidos de orçamento por mês.
- **História:** como dona do site, quero ver quantas visitas o site teve e quantos pedidos de orçamento a conversa gerou, por serviço, para saber se o site vende e onde o cliente desiste.
- **Regras de negócio:**
  - A medição não usa cookies nem guarda dados pessoais de quem visita, e por isso dispensa o aviso de cookies.
  - Mede visitas por idioma e, na conversa do R-06: quantas começam (por posição: topo, serviço, contato), em que passo desistem e quantos terminam enviando pelo WhatsApp ou pelo e-mail, por serviço. Nunca mede o conteúdo das respostas.
  - Custo zero, se possível; se a ferramenta tiver custo, a escolha vai à pessoa na spec.
- **Casos de erro:** visitante com bloqueador de anúncios: a medição não acontece e o site funciona igual.
- **Critérios de sucesso:**
  - [ ] As visitas aparecem no painel da ferramenta escolhida em até 24 horas.
  - [ ] Inícios, desistências por passo e envios da conversa aparecem separados por serviço e por posição.
  - [ ] Nenhuma resposta da conversa chega à ferramenta de medição.
  - [ ] Com o script de medição bloqueado, nenhuma função do site deixa de funcionar.
- **Dependências:** R-06 e R-14.
- **Telas:** sem interface.
- **Peso:** valor médio; esforço P; risco médio (dados de visitantes e possível custo).
- **Premissas:** que existe uma ferramenta que mede cliques sem cookies a custo zero. Confirmar na documentação oficial, na spec, junto com a escolha da hospedagem.
- **Prioridade proposta:** 9, depois que o site já está no ar.
- **Fora do escopo:** mapa de calor, gravação de sessão e contagem de vendas fechadas (fica com a pessoa).

---

## Objetivo, sinais e métricas

- **Objetivo:** construir a autoridade da Ivy como quem resolve problemas de negócio com software, para que negócios pequenos e médios peçam orçamento.
- **Sinais:** clientes chegam dizendo que viram o site ou um projeto; pedidos de orçamento citam um serviço da vitrine.
- **Métricas:** pedidos de orçamento por mês, por serviço (R-10), e visitas por idioma. Orçamentos fechados ficam com a pessoa. Desempenho e acessibilidade viram metas no `CONSTRAINTS.md`.

## Retirados em 2026-12-09

A pessoa trocou o posicionamento por completo: o site deixa de buscar emprego e passa a vender serviços. Saem:

- **R-05 Experiência profissional, R-08 Certificações e R-12 Currículo para baixar:** eram provas para recrutador. A experiência e as certificações podem voltar como argumento de confiança dentro de outra seção, se a pessoa quiser.
- **R-09 Gráfico de contribuições e R-13 Últimas contribuições do GitHub:** eram sinais de constância para líder técnico. Saem também o token do GitHub e a republicação diária, que eram as duas partes de área sensível.
- **R-11 Habilidades e stack:** para o cliente não técnico, a tecnologia aparece dentro de cada projeto (R-03), em segundo plano. Retirada confirmada pela pessoa em 2026-12-09.

## Decisões da pessoa

**2026-12-09 (mudança de posicionamento):**
1. **Objetivo:** vender serviços; autoridade primeiro, a venda como consequência. A busca por emprego sai do site.
2. **Cliente:** negócios pequenos e médios, não técnicos, por Instagram, WhatsApp ou indicação.
3. **Serviços:** conforme a demanda do cliente, apresentados como catálogo; o formato se decide na interface.
4. **Sucesso:** pedidos de orçamento por mês. Uma conversa no formato dos assistentes de IA faz a qualificação inicial do cliente e monta a mensagem que ele envia pelo WhatsApp; o e-mail é a alternativa.
5. **Idiomas:** português e inglês desde a primeira versão.
6. **Domínio próprio:** entra (custo anual). A hospedagem volta a ser avaliada na spec.
7. **Prova:** projetos que a Ivy cria para compor o site; depoimentos e casos de cliente só quando forem reais.
8. **Conversa com IA:** o assistente de IA é construído fora deste projeto. Aqui se constrói só a interface do chat, em modo roteirizado (perguntas fixas, nada sai do navegador) até a IA ficar pronta. A ligação com a IA é uma tarefa futura e Profunda.
9. **Sem preço no site** e **site pessoal**, com o nome dela, não como estúdio. **R-11 (habilidades e stack) sai.**

**2026-11-28 (versão anterior):** e-mail profissional definido e guardado só no arquivo de conteúdo (continua valendo no R-06). As decisões sobre currículo, GitHub e freelance deixaram de valer com a retirada de R-05, R-09, R-12 e R-13.
