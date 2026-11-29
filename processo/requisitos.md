# Requisitos

Fase 2 do método. Escritos pela Lead com o guia do Product, a partir do entendimento confirmado pela pessoa em 2026-11-28. **Situação: aprovados pela pessoa em 2026-11-28 (lista, pesos e ordem), na sessão da Lead.** A ordem é a de construção; a ordem e o desenho das seções na página são do Designer, com aprovação da pessoa.

Quem usa o site: recrutadores e líderes técnicos que chegam pelo link do LinkedIn ou do currículo e decidem em cerca de 30 segundos. Quem mantém o site: a própria pessoa (Ivy), que troca projetos e textos com frequência.

Metas de desempenho e acessibilidade não são requisitos: vão para o `CONSTRAINTS.md`, que a Lead escreve com a pessoa na Fase 2.

| ID | Requisito | Valor | Esforço | Risco | Prioridade proposta |
|---|---|---|---|---|---|
| R-01 | Apresentação em 30 segundos | alto | P | baixo | 1 |
| R-02 | Site em português e inglês | alto | M | médio | 2 |
| R-03 | Vitrine de projetos | alto | M | baixo | 3 |
| R-04 | Cadastrar ou trocar um projeto por arquivo | alto | P | baixo | 4 |
| R-05 | Experiência profissional | alto | P | baixo | 5 |
| R-06 | Contato | alto | P | médio | 6 |
| R-07 | Prévia ao compartilhar o link | médio | P | baixo | 7 |
| R-08 | Certificações | médio | P | baixo | 8 |
| R-09 | Gráfico de contribuições do GitHub | médio | M | médio | 9 |
| R-13 | Últimas contribuições no GitHub | médio | P | médio | 10 |
| R-10 | Medir visitas e cliques de contato | médio | P | médio | 11 |
| R-11 | Habilidades e stack | médio | P | baixo | 12 (conteúdo definido depois) |
| R-12 | Currículo para baixar | médio | P | baixo | 13 |

**Telas:** todos os requisitos ficam numa página única, com uma seção cada, nas versões celular e desktop. O desenho é do Designer e entra em `processo/telas/` depois de aprovado.

---

## R-01 · Apresentação em 30 segundos

- **Necessidade:** "preciso entender em segundos quem é essa pessoa, o que ela faz e para que vaga serve, para decidir se continuo lendo." Veio da entrevista (confirmado).
- **História:** como recrutador, quero ver logo no topo o nome, o posicionamento e o nível de vaga, para decidir em 30 segundos se a pessoa serve.
- **Regras de negócio:**
  - O topo mostra o nome, o posicionamento ("full stack com foco em IA") e o nível buscado ("estágio ou júnior"), sem precisar rolar a página, no celular (360 × 640) e no desktop (1280 × 720).
  - O topo traz atalhos visíveis para Contato (R-06), GitHub e LinkedIn.
  - O texto do topo vem do arquivo de conteúdo (R-04), nos dois idiomas.
- **Casos de erro:** link externo do GitHub ou do LinkedIn ausente no conteúdo: o atalho não aparece, e a página não quebra.
- **Critérios de sucesso:**
  - [ ] Nome, posicionamento e nível de vaga visíveis sem rolar, em 360 × 640 e em 1280 × 720.
  - [ ] Os atalhos de Contato, GitHub e LinkedIn funcionam e abrem o destino certo (os externos em nova aba).
  - [ ] Sem o link do LinkedIn no conteúdo, o atalho some, e o resto continua igual.
- **Dependências:** R-02 e R-04 para o conteúdo bilíngue (podem nascer juntos na primeira tarefa).
- **Telas:** página inicial, seção de apresentação.
- **Peso:** valor alto (é o que o recrutador vê primeiro); esforço P; risco baixo.
- **Premissas:** que "full stack com foco em IA" é o texto certo. Confirmar com a pessoa na revisão do conteúdo.
- **Prioridade proposta:** 1, porque é o que decide os 30 segundos.
- **Fora do escopo:** animação elaborada e vídeo de apresentação.

## R-02 · Site em português e inglês

- **Necessidade:** "quero que recrutadores do Brasil e de fora leiam o site no idioma deles." Confirmado na entrevista.
- **História:** como recrutador, quero ler o site no meu idioma e trocar de idioma com um clique, para entender o conteúdo sem tradutor.
- **Regras de negócio:**
  - Cada idioma tem endereço próprio (por exemplo `/pt` e `/en`), para o link compartilhado abrir no idioma certo e os buscadores indexarem os dois.
  - Na primeira visita ao endereço raiz, o site abre no idioma do navegador: português quando o navegador está em português, inglês nos demais casos.
  - O seletor de idioma aparece em toda a página e mantém a pessoa na mesma seção ao trocar.
  - Todo texto, inclusive o dos projetos e das certificações, existe nos dois idiomas. Nomes próprios e de tecnologias não se traduzem.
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
- **Premissas:** que a pessoa vai escrever ela mesma o texto em inglês, ou revisar o que a Lead propuser. Confirmar na revisão do conteúdo.
- **Prioridade proposta:** 2. Fazer cedo, porque mudar a estrutura de idiomas depois custa caro.
- **Fora do escopo:** terceiro idioma e tradução automática.

## R-03 · Vitrine de projetos

- **Necessidade:** "preciso ver provas de que a pessoa entrega, principalmente com IA." Confirmado na entrevista.
- **História:** como líder técnico, quero ver cada projeto com o problema, o que a pessoa fez, a stack e os links, para julgar a capacidade dela.
- **Regras de negócio:**
  - Cada projeto mostra título, resumo do problema (até 2 frases), o papel da pessoa, as tecnologias, se usa IA (com destaque visual) e os links para o repositório e para a demonstração.
  - Projetos marcados como destaque aparecem primeiro. Os demais seguem do mais recente ao mais antigo.
  - A primeira versão mostra de 2 a 6 projetos.
- **Casos de erro:**
  - Projeto sem demonstração: o botão de demo não aparece, e o do repositório continua.
  - Projeto sem nenhum link: aparece sem botões, com o texto.
  - Nenhum projeto cadastrado: a seção inteira some do site e do menu, sem deixar título vazio.
- **Critérios de sucesso:**
  - [ ] Cada projeto mostra título, resumo, papel, tecnologias e links presentes no conteúdo.
  - [ ] Os projetos com IA têm o destaque visual definido nas telas.
  - [ ] A ordem é: destaques primeiro, depois do mais recente ao mais antigo.
  - [ ] Projeto sem demo não mostra botão de demo; com zero projetos, a seção e o item do menu não aparecem.
- **Dependências:** R-04 (formato do conteúdo) e R-02.
- **Telas:** página inicial, seção de projetos (com e sem demo, com e sem IA).
- **Peso:** valor alto (é a prova principal); esforço M; risco baixo.
- **Premissas:** que a primeira versão sai com 2 ou 3 projetos atuais, que depois serão trocados. Confirmar quando a pessoa enviar o material.
- **Prioridade proposta:** 3.
- **Fora do escopo:** página de detalhe por projeto, filtros e busca. Ficam para uma versão futura.

## R-04 · Cadastrar ou trocar um projeto por arquivo

- **Necessidade:** "preciso trocar projetos com frequência, sem mexer no código das telas." Confirmado (publicar logo e ir atualizando).
- **História:** como dona do site, quero acrescentar, editar ou remover um projeto mexendo num único arquivo de conteúdo, para manter o portfólio atualizado em minutos.
- **Regras de negócio:**
  - Cada projeto é um arquivo de conteúdo, com os campos do R-03 nos dois idiomas, no mesmo arquivo.
  - Acrescentar, editar ou remover um projeto não exige tocar em nenhum componente.
  - O formato tem uma validação: campo obrigatório faltando, data inválida ou link malformado faz o build falhar com a mensagem do arquivo e do campo.
  - O mesmo mecanismo vale para experiência (R-05), certificações (R-08), habilidades (R-11) e os textos do topo (R-01).
- **Casos de erro:** arquivo com campo obrigatório faltando, link sem `https://` ou data fora do formato: o build falha e diz o quê e onde.
- **Critérios de sucesso:**
  - [ ] Um projeto novo aparece no site depois de acrescentar um arquivo e publicar, sem alterar outro arquivo.
  - [ ] Remover o arquivo remove o projeto do site.
  - [ ] Campo obrigatório faltando ou link inválido faz o build falhar com mensagem que cita o arquivo e o campo.
  - [ ] Um guia curto no repositório explica como acrescentar um projeto.
- **Dependências:** nenhuma (é a base de R-01, R-03, R-05, R-08 e R-11).
- **Telas:** sem interface.
- **Peso:** valor alto (é o que permite "publicar logo e ir atualizando"); esforço P; risco baixo.
- **Premissas:** que editar um arquivo no repositório é simples o bastante para a pessoa. "Sem painel administrativo" foi confirmado no entendimento; confirmar o formato na primeira troca real de projeto.
- **Prioridade proposta:** 4, construído junto com R-03.
- **Fora do escopo:** painel administrativo, banco de dados e CMS externo.

## R-05 · Experiência profissional

- **Necessidade:** "preciso ver se a pessoa já trabalhou como dev de verdade." Hipótese da Lead a partir do material (freelance e suporte CLT), aceita no entendimento.
- **História:** como recrutador, quero ver a experiência como dev freelancer e a experiência em suporte, para avaliar a vivência profissional.
- **Regras de negócio:**
  - Cada experiência mostra o papel, o tipo de vínculo (freelance, CLT), o período (mês e ano de início e de fim, ou "atual") e de 1 a 3 frases sobre o que a pessoa fez e o resultado.
  - A experiência como dev vem antes da de suporte. Dentro de cada grupo, da mais recente à mais antiga.
  - Como apresentar os trabalhos de freelance (nomes de clientes, nível de detalhe) fica para depois, por decisão da pessoa em 2026-11-28. A primeira versão cria a seção com a estrutura e o conteúdo que a pessoa fornecer; nome de cliente só entra com a autorização dele.
- **Casos de erro:** experiência sem data de fim mostra "atual"; data de fim anterior à de início faz o build falhar.
- **Critérios de sucesso:**
  - [ ] Cada experiência mostra papel, vínculo, período e descrição nos dois idiomas.
  - [ ] Experiência de dev aparece antes da de suporte.
  - [ ] Sem data de fim, aparece "atual" ("present" em inglês).
- **Dependências:** R-04 e R-02.
- **Telas:** página inicial, seção de experiência.
- **Peso:** valor alto (o freelance é a prova mais forte hoje); esforço P; risco baixo.
- **Premissas:** que a pessoa pode citar os trabalhos de freelance. A forma de apresentá-los é decidida depois.
- **Prioridade proposta:** 5.
- **Fora do escopo:** formação acadêmica detalhada (pode entrar numa linha da apresentação, se a pessoa quiser).

## R-06 · Contato

- **Necessidade:** "quando gosto do perfil, preciso falar com a pessoa sem esforço." Confirmado (o objetivo é ser chamada para entrevista).
- **História:** como recrutador, quero achar o contato em qualquer ponto da página, para convidar a pessoa para uma entrevista.
- **Regras de negócio:**
  - A seção de contato traz LinkedIn, GitHub e o e-mail profissional que a pessoa definiu em 2026-11-28 (link `mailto:`), com um botão "copiar e-mail". O endereço fica só no arquivo de conteúdo do site, não nos documentos do processo.
  - O atalho de contato do topo (R-01) leva a esta seção.
  - A primeira versão não tem formulário: um formulário recebe entrada não confiável e dados pessoais de quem escreve, o que é área sensível do método e pede backend e proteção contra spam.
- **Casos de erro:** navegador sem permissão de área de transferência: o botão "copiar" mostra o e-mail selecionável e a mensagem "copie manualmente".
- **Critérios de sucesso:**
  - [ ] LinkedIn, GitHub e e-mail abrem o destino certo.
  - [ ] "Copiar e-mail" copia o endereço e confirma com uma mensagem visível e anunciada a leitores de tela.
  - [ ] Sem a permissão da área de transferência, o e-mail aparece selecionável com a mensagem de copiar manualmente.
- **Dependências:** R-02.
- **Telas:** página inicial, seção de contato (com os estados copiado e erro ao copiar).
- **Peso:** valor alto (é a conversão); esforço P; risco médio (o e-mail fica público e recebe spam).
- **Premissas:** nenhuma; o e-mail profissional foi definido pela pessoa.
- **Prioridade proposta:** 6.
- **Fora do escopo:** formulário de contato e agendamento.

## R-07 · Prévia ao compartilhar o link

- **Necessidade:** "quando o link aparece no LinkedIn ou numa mensagem, ele precisa parecer profissional." Hipótese da Lead, ligada ao canal confirmado (link no LinkedIn e no currículo).
- **História:** como recrutador, quero ver nome, posicionamento e imagem na prévia do link, para reconhecer o portfólio antes de abrir.
- **Regras de negócio:**
  - Cada idioma tem título, descrição e imagem de prévia próprios (Open Graph e Twitter Card).
  - A página tem título e descrição para buscadores nos dois idiomas, e os dois idiomas se declaram como alternativos um do outro.
- **Casos de erro:** imagem de prévia ausente: a prévia sai só com título e descrição, sem imagem quebrada.
- **Critérios de sucesso:**
  - [ ] Um validador de Open Graph mostra título, descrição e imagem corretos para `/pt` e para `/en`.
  - [ ] As duas páginas declaram uma à outra como versão em outro idioma.
- **Dependências:** R-02.
- **Telas:** imagem de prévia (1200 × 630), nos dois idiomas.
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** que o LinkedIn é o canal principal de compartilhamento. Confirmado na entrevista.
- **Prioridade proposta:** 7, barato e visto antes de qualquer clique.
- **Fora do escopo:** estratégia de SEO além do básico.

## R-08 · Certificações

- **Necessidade:** "quero ver formação complementar, principalmente em IA." Confirmado (a pessoa tem certificações).
- **História:** como recrutador, quero ver as certificações com o emissor e um link de verificação, para confiar nelas.
- **Regras de negócio:**
  - Cada certificação mostra nome, emissor, mês e ano e, quando existir, o link de verificação.
  - As de IA aparecem primeiro; dentro de cada grupo, da mais recente à mais antiga.
  - Com mais de 6 certificações, aparecem 6, e as outras abrem num "ver todas".
- **Casos de erro:** certificação sem link de verificação: aparece sem o link, sem botão quebrado. Nenhuma certificação: a seção some.
- **Critérios de sucesso:**
  - [ ] Cada certificação mostra nome, emissor e data, e o link quando houver.
  - [ ] As de IA vêm primeiro.
  - [ ] Com 7 ou mais, aparecem 6 e o "ver todas" mostra o resto.
- **Dependências:** R-04 e R-02.
- **Telas:** página inicial, seção de certificações (com até 6 e com o "ver todas").
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** que as certificações têm link de verificação. Confirmar quando a pessoa enviar a lista.
- **Prioridade proposta:** 8.
- **Fora do escopo:** imagem do certificado em tamanho cheio.

## R-09 · Gráfico de contribuições do GitHub

- **Necessidade:** "quero ver constância: a pessoa programa de verdade, com frequência." Confirmado (1521 contribuições em 2026; a pessoa pediu "a famosa tela de contribuições" em 2026-11-28).
- **História:** como líder técnico, quero ver o gráfico de contribuições dos últimos 12 meses, com o total, para avaliar a constância.
- **Regras de negócio:**
  - O gráfico mostra os últimos 12 meses, um quadrado por dia, com a intensidade pela quantidade de contribuições, como no perfil do GitHub, nas cores da identidade aprovada.
  - Acima do gráfico: o total de contribuições no período, a data da última atualização e o link para o perfil.
  - Os dados são obtidos no build, nunca no navegador de quem visita. O site é republicado automaticamente pelo menos uma vez por dia, para o gráfico não envelhecer.
  - No celular, o gráfico rola na horizontal e começa mostrando os meses mais recentes.
  - Cada dia tem um texto para leitores de tela ("12 contribuições em 3 de novembro de 2026"), e o total aparece também em texto.
- **Casos de erro:**
  - A consulta ao GitHub falha no build: o site usa os últimos dados salvos, mostra a data deles, e o build não quebra.
  - Nunca houve dados salvos: a seção mostra só o total salvo à mão no conteúdo e o link para o perfil.
- **Critérios de sucesso:**
  - [ ] O total e a distribuição por dia batem com o perfil do GitHub na data do build.
  - [ ] Com a consulta indisponível, o build passa e o site mostra os últimos dados salvos com a data.
  - [ ] No celular (360 px), o gráfico rola na horizontal, começa nos meses recentes e não quebra a largura da página.
  - [ ] Um leitor de tela lê o total e a quantidade de cada dia.
- **Dependências:** R-02.
- **Telas:** página inicial, seção de atividade (com dados, com dados antigos e sem dados).
- **Peso:** valor médio; esforço M; risco médio. Os dados do gráfico vêm da API GraphQL do GitHub, que exige um token guardado como segredo na Vercel, e a republicação diária mexe em CI e publicação. As duas coisas são áreas sensíveis: a tarefa será Profunda, e o Architect decide o caminho na spec.
- **Premissas:** que as contribuições em repositórios privados aparecem no total, como no perfil. Depende da configuração do perfil; confirmar na spec.
- **Prioridade proposta:** 9.
- **Fora do escopo:** lista de repositórios e linguagens mais usadas.

## R-13 · Últimas contribuições no GitHub

- **Necessidade:** "quero ver no que a pessoa está trabalhando agora." Confirmado (a pessoa pediu "as últimas contribuições" em 2026-11-28).
- **História:** como líder técnico, quero ver as contribuições públicas mais recentes, para saber em que a pessoa trabalha hoje.
- **Regras de negócio:**
  - Mostra as 5 contribuições públicas mais recentes: o tipo (commit, pull request, issue, repositório novo), o repositório, a data e o link.
  - Só entra atividade pública. Nada de repositório privado.
  - Os dados vêm no mesmo build e na mesma republicação diária do R-09.
- **Casos de erro:**
  - Consulta falha: usa a última lista salva, com a data, sem quebrar o build.
  - Nenhuma atividade pública recente: a lista some, e o gráfico do R-09 continua.
- **Critérios de sucesso:**
  - [ ] As 5 contribuições mostradas são as 5 públicas mais recentes na data do build, com tipo, repositório, data e link.
  - [ ] Nenhum repositório privado aparece.
  - [ ] Com a consulta indisponível, o build passa e a última lista salva aparece com a data.
- **Dependências:** R-09.
- **Telas:** página inicial, seção de atividade, abaixo do gráfico.
- **Peso:** valor médio; esforço P; risco médio (o mesmo do R-09).
- **Premissas:** que as contribuições recentes são públicas o bastante para mostrar algo. Confirmar olhando o perfil.
- **Prioridade proposta:** 10, logo depois do R-09.
- **Fora do escopo:** atividade em tempo real.

## R-10 · Medir visitas e cliques de contato

- **Necessidade:** "preciso saber se o site está sendo visto e se leva ao contato." Confirmado (sinal de apoio aceito).
- **História:** como dona do site, quero ver quantas visitas o site teve e quantos cliques em contato, LinkedIn e GitHub, para saber se o portfólio funciona.
- **Regras de negócio:**
  - A medição não usa cookies nem guarda dados pessoais de quem visita, e por isso dispensa o aviso de cookies.
  - Mede visitas por idioma e cliques em contato, e-mail, LinkedIn e GitHub.
  - Custo zero.
- **Casos de erro:** visitante com bloqueador de anúncios: a medição não acontece e o site funciona igual.
- **Critérios de sucesso:**
  - [ ] As visitas aparecem no painel da ferramenta escolhida em até 24 horas.
  - [ ] Os cliques em contato, e-mail, LinkedIn e GitHub aparecem separados.
  - [ ] Com o script de medição bloqueado, nenhuma função do site deixa de funcionar.
- **Dependências:** R-06.
- **Telas:** sem interface.
- **Peso:** valor médio; esforço P; risco médio (dados de visitantes e possível custo).
- **Premissas:** que existe uma ferramenta gratuita que mede eventos de clique sem cookies. A Lead acredita que a medição de eventos personalizados da Vercel exige plano pago. Isso precisa ser confirmado na documentação oficial na spec; se for pago, a alternativa é outra ferramenta gratuita, ou medir só as visitas.
- **Prioridade proposta:** 11, depois que o site já está no ar.
- **Fora do escopo:** mapa de calor e gravação de sessão.

## R-11 · Habilidades e stack

- **Necessidade:** "quero ver rapidamente as tecnologias que a pessoa domina." Confirmado; o conteúdo será definido pela pessoa quando a seção for criada.
- **História:** como recrutador, quero ver as tecnologias agrupadas (front, back, IA, ferramentas), para comparar com a vaga.
- **Regras de negócio:**
  - As habilidades vêm em grupos, e o grupo de IA aparece primeiro.
  - Sem barras de porcentagem ou notas: só a lista, de preferência ligada aos projetos em que a tecnologia foi usada.
- **Casos de erro:** nenhuma habilidade cadastrada: a seção some.
- **Critérios de sucesso:**
  - [ ] As habilidades aparecem agrupadas, com IA primeiro.
  - [ ] Sem habilidades cadastradas, a seção e o item do menu não aparecem.
- **Dependências:** R-04 e R-02.
- **Telas:** página inicial, seção de habilidades.
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** nenhuma; o conteúdo é da pessoa.
- **Prioridade proposta:** 12. A estrutura pode entrar antes, e o conteúdo quando a pessoa definir.
- **Fora do escopo:** avaliação de nível por tecnologia.

## R-12 · Currículo para baixar

- **Necessidade:** "o processo seletivo pede o currículo em PDF." Proposto pela Lead e confirmado pela pessoa em 2026-11-28 (ela fornece os PDFs).
- **História:** como recrutador, quero baixar o currículo em PDF no idioma da página, para anexar ao processo seletivo.
- **Regras de negócio:**
  - Um botão baixa o PDF do idioma da página.
  - O PDF não traz telefone nem endereço, porque fica público.
- **Casos de erro:** PDF de um idioma ausente: o botão não aparece nesse idioma.
- **Critérios de sucesso:**
  - [ ] O botão baixa o PDF do idioma certo.
  - [ ] Sem o PDF do idioma, o botão não aparece.
- **Dependências:** R-02.
- **Telas:** botão na apresentação ou no contato.
- **Peso:** valor médio; esforço P; risco baixo (dados pessoais no PDF, controlados pela regra acima).
- **Premissas:** que a pessoa terá o PDF nos dois idiomas; sem um deles, vale o caso de erro.
- **Prioridade proposta:** 13.
- **Fora do escopo:** gerar o PDF a partir do conteúdo do site.

---

## Objetivo, sinais e métricas

- **Objetivo:** conseguir entrevistas para vagas de estágio ou júnior como dev full stack com foco em IA.
- **Sinais:** recrutadores citam o site ou chamam a pessoa depois de vê-lo; pelo menos uma entrevista vem de uma candidatura com o link.
- **Métricas:** visitas por idioma e cliques em contato (R-10); a contagem de entrevistas fica com a pessoa. Desempenho e acessibilidade viram metas no `CONSTRAINTS.md`.

## Decisões da pessoa (2026-11-28)

1. **E-mail no site (R-06):** e-mail profissional definido; fica só no arquivo de conteúdo.
2. **Currículo em PDF (R-12):** entra; a pessoa fornece os PDFs.
3. **GitHub (R-09 e R-13):** gráfico de contribuições e últimas contribuições.
4. **Freelance (R-05):** a forma de apresentar fica para depois; a seção é criada agora.
