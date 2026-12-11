# Requisitos

Fase 2 do método. Escritos pela Lead com o guia do Product. **Situação: reescritos em 2026-12-09 para o posicionamento novo (vender serviços), a partir da declaração de intenção confirmada pela pessoa no mesmo dia, e aprovados por ela em 2026-12-09 (lista, pesos e ordem), na sessão da Lead. No mesmo dia, depois da revisão das personas no PR #8, a pessoa decidiu quatro pontos (e-mail em texto, número fora do repositório, idioma padrão e aviso de privacidade, R-16) e a Lead ajustou ordem, esforço e critérios; a versão final é a aprovada no merge do PR #8.** A versão anterior, voltada a conseguir entrevistas, foi aprovada em 2026-11-28 e está no histórico do Git (PR #1). A ordem abaixo é a de construção; a ordem e o desenho das seções na página são do Designer, com aprovação da pessoa.

Quem usa o site: donos e gestores de negócios pequenos e médios, não técnicos, que chegam por Instagram, WhatsApp ou indicação. O site constrói a autoridade da Ivy como Software Engineer que resolve problemas de negócio com software, em serviços variados (sistemas, automações, integrações, aplicativos, dados, IA e também sites), e, com isso, leva ao pedido de orçamento. O site não se apresenta como de quem só faz sites. Quem mantém o site: a própria Ivy, que acrescenta serviços e projetos com frequência.

Metas de desempenho, acessibilidade e cabeçalhos de segurança não são requisitos: vão para o `CONSTRAINTS.md`, que a Lead escreve com a pessoa na Fase 2 (ver "Para a spec e o `CONSTRAINTS.md`", no fim).

**Como ler os critérios:** cada critério é marcado `[auto]` (vira teste automático da Builder) ou `[manual: quem]` (verificação feita por alguém, com registro na issue). Julgamentos de texto ("sem jargão", "não copia marca") são revisão de conteúdo da pessoa ou do Designer, não teste. Os testes usam conteúdo de fixture, com número e e-mail falsos: o número e o e-mail reais nunca aparecem em testes nem no log do CI.

| ID | Requisito | Valor | Esforço | Risco | Trilha esperada | Prioridade proposta |
|---|---|---|---|---|---|---|
| R-01 | Apresentação: quem é e que problema resolve | alto | P | baixo | Padrão | 1 |
| R-02 | Site em português e inglês | alto | M | médio | Padrão | 2 |
| R-04 | Cadastrar ou trocar serviços e projetos por arquivo | alto | P | baixo | Padrão | 3 |
| R-06 | Conversa de orçamento (interface de chat) | alto | G (três tarefas) | médio | Profundo | 4 |
| R-14 | Vitrine de serviços | alto | M | baixo | Padrão | 5 |
| R-03 | Projetos como prova | alto | M | baixo | Padrão | 6 |
| R-17 | Para quem eu trabalho | médio | P | baixo | Padrão | 7 |
| R-18 | Como eu trabalho | médio | P | baixo | Padrão | 8 |
| R-19 | Sobre mim | médio | P | baixo | Padrão | 9 |
| R-16 | Aviso de privacidade | alto | P | médio | Padrão | 10 |
| R-07 | Prévia ao compartilhar o link | médio | P | baixo | Padrão | 11 |
| R-15 | Domínio próprio | alto | P | médio | Profundo | 12 |
| R-10 | Medir visitas | médio | P | baixo | Profundo | 13 |

Retirados com a mudança de posicionamento: R-05, R-08, R-09, R-11, R-12 e R-13 (ver o fim do documento). No plano, cada requisito com mais de três critérios vira mais de uma tarefa (guia do Product).

**Telas:** os requisitos com interface ficam numa página única, com uma seção cada, nas versões celular e desktop, salvo se o Designer propuser outra organização e a pessoa aprovar. A conversa (R-06) abre como painel sobre a página. R-04, R-10 e R-15 não têm interface. O desenho é do Designer e entra em `processo/telas/` depois de aprovado.

**Ordem da página aprovada pela pessoa em 2026-12-10:** topo (R-01) · para quem eu trabalho (R-17) · serviços (R-14) · projetos (R-03) · como eu trabalho (R-18) · sobre mim (R-19) · vamos conversar (R-06) · rodapé (R-16 e R-02).

**Pouco texto, mídia forte (decisão da pessoa em 2026-12-10):** cada seção tem um título curto e, no máximo, uma linha de apoio; o peso fica nas imagens, nas animações e nos vídeos. Limites que valem em toda seção:
- O botão de orçamento aparece e responde antes de qualquer mídia pesada.
- Vídeo é curto, em loop, sem som, carrega só quando entra na tela, tem imagem de capa e controle de pausar; com `prefers-reduced-motion`, fica parado na imagem de capa.
- A informação que sai da tela continua no texto alternativo e nas legendas, para leitores de tela e buscadores.
- As metas de peso e de velocidade no celular vão para o `CONSTRAINTS.md`.

**Mobile-first (decisão da pessoa em 2026-12-10):** o celular é o formato principal, porque o cliente chega pelo Instagram e pelo WhatsApp. O desenho nasce em 360 px e só depois se amplia para tablet e desktop; a construção segue igual: estilos escritos para o celular, com `min-width` para telas maiores, e testes e metas de desempenho medidos primeiro no celular.

**Fugir do comum (decisão da pessoa em 2026-12-10):** o site não pode parecer feito a partir de um template, nem no desenho nem na construção.
- Evita: topo com texto à esquerda e imagem à direita, grade de três cartões iguais, seções todas centralizadas com o mesmo ritmo, ícones genéricos em círculos, a sequência pronta de landing page e a estética genérica de IA (degradês, roxo).
- Prefere: composição editorial e assimétrica, tipografia em escala extrema, quebras de grade e sobreposição, ritmo variado entre seções, transições que contam uma história ao rolar e microinterações com personalidade.
- O que não se quebra: o botão de orçamento visível e claro, a leitura e a navegação óbvias para quem não é técnico, a WCAG 2.2 AA (teclado e `prefers-reduced-motion`) e o desempenho no celular.
- Para o Designer: o contrato de cada tela diz o que a torna fora do comum e que padrão comum ela evita.
- Para a Builder: a construção segue o desenho aprovado em `processo/telas/` à risca. Não troca uma composição do desenho por um componente pronto de biblioteca ou de template. Quando o desenho for difícil de construir, a Builder pergunta à Lead, sem simplificar por conta própria.

---

## R-01 · Apresentação: quem é e que problema resolve

- **Necessidade:** "preciso entender logo se essa pessoa resolve o meu tipo de problema e como falar com ela." Da entrevista de 2026-12-09 (confirmado).
- **História:** como dono ou gestor de um negócio, quero ver logo no topo quem é a Ivy, que tipo de problema ela resolve e como pedir um orçamento, para decidir se continuo lendo.
- **Regras de negócio:**
  - O topo mostra o nome, o título profissional "Software Engineer" (igual nos dois idiomas, campo não traduzível), uma frase curta sobre o que a Ivy resolve para negócios, escrita para quem não é técnico (resultado, não tecnologia; até 60 caracteres, cerca de 8 palavras), a mídia do topo (vídeo ou imagem, a decidir no desenho) e o botão de pedir orçamento, sem precisar rolar a página, no celular (360 × 640) e no desktop (1280 × 720).
  - O botão de orçamento é um link para a seção de contato (R-06), que o JavaScript transforma em abertura da conversa.
  - O topo tem um menu de navegação com links para as seções que existem (serviços, projetos, como trabalho, sobre, contato). O link de uma seção vazia não aparece.
  - O texto do topo vem do arquivo de conteúdo (R-04), nos dois idiomas.
- **Casos de erro:** seção de serviços ou de projetos vazia: o link do menu para ela some, e o resto continua.
- **Critérios de sucesso:**
  - [ ] `[auto]` Nome, título profissional, frase do que resolve e botão de orçamento visíveis sem rolar, em 360 × 640 e em 1280 × 720, nos dois idiomas.
  - [ ] `[auto]` A frase do topo tem até 60 caracteres e nenhum termo da lista de termos técnicos do conteúdo (linguagem, framework ou ferramenta); `[manual: pessoa]` a frase foi aprovada na revisão de conteúdo.
  - [ ] `[auto]` Com o conteúdo sem serviços ou sem projetos, o link do menu correspondente não aparece.
  - [ ] `[auto]` O menu leva a cada seção existente.
- **Dependências:** R-02 e R-04. A abertura da conversa pelo botão é critério do R-06.
- **Telas:** página inicial, seção de apresentação e menu.
- **Peso:** valor alto (é o que o cliente vê primeiro); esforço P; risco baixo.
- **Premissas:** nenhuma. A pessoa confirmou em 2026-12-09 que o site é pessoal: ela aparece com o próprio nome, não como estúdio.
- **Prioridade proposta:** 1.
- **Fora do escopo:** vídeo de apresentação.

## R-02 · Site em português e inglês

- **Necessidade:** "quero atender clientes do Brasil e de fora." Confirmado na entrevista de 2026-12-09 (a pessoa manteve os dois idiomas).
- **História:** como cliente, quero ler o site no meu idioma e trocar de idioma com um clique, para entender o que a Ivy oferece sem tradutor.
- **Regras de negócio:**
  - Cada idioma tem endereço próprio, `/pt` e `/en`, para o link compartilhado abrir no idioma certo e os buscadores indexarem os dois. O `<html lang>` é `pt-BR` ou `en`.
  - Na raiz, o site abre no idioma do navegador: português quando o primeiro idioma preferido do navegador é qualquer variante de português (`pt`, `pt-BR`, `pt-PT`), inglês nos demais casos. Sem JavaScript e sem detecção possível, a raiz mostra links para os dois idiomas.
  - O idioma padrão de reserva é o **português** (decisão da pessoa em 2026-12-09): um endereço de idioma inexistente (por exemplo `/es`) leva a `/pt`.
  - Todo redirecionamento vai para um caminho fixo (`/pt` ou `/en`, mais uma seção conhecida), nunca para um destino montado a partir do endereço pedido.
  - O seletor de idioma fica no cabeçalho e no rodapé e mantém a pessoa na mesma seção ao trocar. As âncoras das seções são iguais nos dois idiomas.
  - Todo texto, inclusive o dos serviços, dos projetos, da conversa e do aviso de privacidade, existe nos dois idiomas. Nomes próprios e de tecnologias não se traduzem.
- **Casos de erro:**
  - Tradução faltando num item de conteúdo, em qualquer dos dois idiomas: o build falha e diz qual arquivo e qual campo faltam.
  - Endereço de idioma inexistente: a pessoa vai para `/pt`, sem erro.
  - Endereço malicioso (por exemplo `//evil.com` ou `/\evil.com`): a pessoa fica no próprio site.
- **Critérios de sucesso:**
  - [ ] `[auto]` Em `/en` não aparece nenhum texto do conteúdo e do dicionário em português (no texto visível e em `aria-label`, `alt` e `title`), e vice-versa, exceto os campos marcados como não traduzíveis.
  - [ ] `[auto]` Um navegador com `pt-BR` ou `pt-PT` como primeiro idioma vai da raiz para `/pt`; um com `en-US` ou `fr-FR` vai para `/en`.
  - [ ] `[auto]` Um item de conteúdo sem um dos idiomas faz o build falhar com a mensagem do arquivo e do campo.
  - [ ] `[auto]` `/es` leva a `/pt`; `//evil.com` e `/\evil.com` não saem do site.
  - [ ] `[auto]` Em `/pt#servicos`, trocar o idioma leva a `/en#servicos`, com a seção na tela.
- **Dependências:** nenhuma. Se os redirecionamentos ficam na hospedagem ou no site, decide a spec; isso define se o teste roda local ou contra uma prévia.
- **Telas:** seletor de idioma no cabeçalho e no rodapé.
- **Peso:** valor alto (restrição da pessoa); esforço M (estrutura de rotas e de conteúdo); risco médio (o custo de manter dois idiomas cai sobre cada atualização, por isso a regra de build).
- **Premissas:** que a pessoa vai escrever ela mesma o texto em inglês, ou revisar o que a Lead propuser.
- **Prioridade proposta:** 2. Fazer cedo, porque mudar a estrutura de idiomas depois custa caro.
- **Fora do escopo:** terceiro idioma, tradução automática e lembrar a escolha de idioma entre visitas.

## R-04 · Cadastrar ou trocar serviços e projetos por arquivo

- **Necessidade:** "preciso acrescentar projetos e ajustar serviços com frequência, sem mexer no código das telas." Confirmado (publicar logo e ir melhorando; sem painel).
- **História:** como dona do site, quero acrescentar, editar ou remover um serviço ou um projeto mexendo num único arquivo de conteúdo, para manter o site atualizado em minutos.
- **Regras de negócio:**
  - Cada serviço e cada projeto é um arquivo de conteúdo, com os campos do R-14 ou do R-03 nos dois idiomas, no mesmo arquivo, e um identificador único.
  - O mesmo mecanismo vale para os textos do topo (R-01), as perguntas do roteiro da conversa (R-06), o e-mail profissional e o aviso de privacidade (R-16). Trocar uma pergunta do roteiro não mexe no código.
  - **O número de WhatsApp não fica no repositório** (decisão da pessoa em 2026-12-09): ele entra na hora de publicar, pela configuração da hospedagem, e o build o lê de lá.
  - Acrescentar, editar ou remover um item não exige tocar em nenhum componente.
  - O formato tem uma validação, e cada recusa faz o build falhar citando o arquivo e o campo:
    - campo obrigatório faltando;
    - link que não começa com `https://` (recusa `http:`, `javascript:` e links relativos);
    - data fora do formato `AAAA-MM`;
    - e-mail malformado;
    - número de WhatsApp na configuração com algo além de dígitos;
    - referência a um identificador que não existe (por exemplo, o exemplo de um serviço apontando para um projeto inexistente).
  - Sem número de WhatsApp na configuração e sem e-mail no conteúdo, o build falha: o site não vai ao ar sem forma de contato.
- **Casos de erro:** os da validação acima.
- **Critérios de sucesso:**
  - [ ] `[auto]` Um projeto ou serviço novo aparece no site depois de acrescentar um arquivo e gerar o build, sem alterar outro arquivo; remover o arquivo remove o item.
  - [ ] `[auto]` Cada regra da validação, com um caso de fixture, faz o build falhar com a mensagem que cita o arquivo e o campo.
  - [ ] `[auto]` Sem WhatsApp e sem e-mail, o build falha.
  - [ ] `[manual: pessoa]` Um guia curto no repositório explica como acrescentar um serviço e um projeto, e a pessoa acrescentou um item seguindo só o guia.
- **Dependências:** nenhuma (é a base de R-01, R-03, R-06, R-14 e R-16).
- **Telas:** sem interface.
- **Peso:** valor alto (é o que permite publicar logo e ir melhorando); esforço P; risco baixo.
- **Premissas:** que editar um arquivo no repositório é simples o bastante para a pessoa. Confirmar na primeira troca real.
- **Prioridade proposta:** 3, construído junto com o primeiro requisito que mostra conteúdo.
- **Fora do escopo:** painel administrativo, banco de dados e CMS externo.

## R-06 · Conversa de orçamento (interface de chat)

- **Necessidade:** "quando gosto do que vi, quero pedir um orçamento sem esforço", e, do lado da Ivy, "quero receber o pedido já filtrado, sabendo o que o cliente precisa." Confirmado em 2026-12-09: a qualificação inicial do cliente acontece numa conversa, no formato dos assistentes de IA de hoje. O assistente de IA é construído fora deste projeto; aqui se constrói a interface da conversa, que funciona em modo roteirizado até a IA ficar pronta.
- **História:** como cliente, quero conversar com o site como converso com um assistente de IA, respondendo poucas perguntas, e mandar o pedido pronto pelo WhatsApp, para começar sem ter de explicar tudo do zero. Como Ivy, quero receber cada pedido com o serviço, o tipo e o porte do negócio, a necessidade, o prazo e o nome, para priorizar e responder rápido.
- **Regras de negócio:**
  - **Interface de chat:** mensagens em balões (do assistente e do cliente), indicador de "digitando", campo de texto com botão de enviar, sugestões de resposta em botões (chips) quando a pergunta tem opções, rolagem automática até a última mensagem e um jeito de recomeçar. O visual segue a identidade do site e não copia marca, nome nem layout de outro produto.
  - **Painel:** a conversa abre como painel sobre a página. Enquanto aberta, o foco fica dentro dela; Escape fecha, e o foco volta ao botão que a abriu. Numa pergunta com chips, o foco vai para o primeiro chip; numa pergunta de texto, para o campo.
  - **Modo roteirizado (primeira versão):** o assistente faz, uma por vez, as perguntas do roteiro, que vêm do conteúdo (R-04). Todas são obrigatórias; resposta só com espaços conta como vazia. As propostas, que valem até a pessoa ajustar:
    1. Qual serviço interessa (chips com os serviços do R-14, mais "ainda não sei").
    2. O tipo e o porte do negócio (chips curtos, mais "outro", com texto de até 80 caracteres).
    3. O que precisa resolver (texto livre, até 500 caracteres).
    4. Para quando (chips de prazo).
    5. O nome de quem está pedindo (até 80 caracteres).
  - **Limites:** os limites contam caracteres visíveis, sem partir emoji nem acento ao cortar. A mensagem final tem no máximo 1.500 caracteres.
  - **Movimento:** a abertura e o fechamento do painel, a entrada de cada mensagem, o "digitando" e o aparecimento dos chips têm animação, no padrão dos assistentes de IA de hoje (como o Claude), definida pelo Designer com gatilho, duração e curva, e sem copiar o produto de referência. Com `prefers-reduced-motion`, nada se move e tudo aparece pronto. A animação nunca atrasa o foco nem o anúncio das mensagens.
  - **Abertura:** a conversa abre pelo botão de orçamento do topo (R-01), pelo botão de cada serviço (R-14) e pela seção de contato. Pelo botão de um serviço, a pergunta 1 já aparece respondida com aquele serviço, e o cliente pode mudar. O serviço pré-escolhido é conferido contra os identificadores do conteúdo; um valor desconhecido é ignorado, nunca mostrado nem enviado.
  - **Envio:** no fim, o assistente mostra o resumo e um botão que abre o WhatsApp da Ivy (`https://wa.me/<dígitos>?text=<mensagem>`) com a mensagem montada a partir das respostas, no idioma da página. O cliente revisa e envia pelo próprio WhatsApp. Uma alternativa abre o e-mail do cliente (`mailto:` com assunto e corpo prontos). Sem número de WhatsApp configurado, o resumo oferece só o e-mail.
  - **Montagem segura:** uma função pura monta a mensagem e as duas URLs a partir das respostas; cada campo é codificado com `encodeURIComponent` (no `mailto:`, a quebra de linha vira `%0D%0A`). O destino (número e e-mail) vem da configuração e do conteúdo, nunca das respostas nem do motor.
  - **Texto nunca como HTML:** o texto do cliente e o do motor aparecem nos balões e no resumo como texto literal.
  - **O estado fica só na memória da página:** as respostas nunca entram na URL da página (query ou hash), no título, no `localStorage` nem no `sessionStorage`. Recomeçar ou fechar a página apaga tudo.
  - **Nada sai antes do clique de envio:** no modo roteirizado, até o cliente clicar em enviar, nenhuma requisição leva as respostas. A única saída é a navegação para o `wa.me` ou o `mailto:` que o cliente dispara. Nenhum dado ligado às respostas vai à medição, que conta só visitas (R-10, decisão da pessoa em 2026-12-11).
  - **Aviso antes do envio:** perto do botão final, uma linha diz que a mensagem será aberta no WhatsApp (Meta) ou no e-mail do cliente, com link para o aviso de privacidade (R-16).
  - **Contato:** a seção de contato no fim da página mostra o botão da conversa, o link direto do WhatsApp e o **e-mail profissional em texto**, com o botão "copiar e-mail" (decisão da pessoa em 2026-12-09). O número de WhatsApp nunca aparece em texto (nem em `aria-label`, `title` ou `alt`), só no `href` do link.
  - **Sem JavaScript:** os botões de orçamento são links para a seção de contato, que funciona sem a conversa.
  - **Motor trocável:** os componentes da interface recebem o "motor da conversa" por injeção e não importam o roteiro. O motor devolve passos estruturados (pergunta com chips, pergunta de texto, resumo) e, no fim, campos estruturados (`servico_id`, `tipo_porte`, `necessidade`, `prazo`, `nome`, com os tamanhos máximos acima); a interface valida os campos e monta a mensagem. Na primeira versão, o motor é o roteiro, que roda no navegador. A IA, quando pronta, entra como outro motor. Se o motor recusar ou passar de 8 segundos sem responder, a interface cai para o roteiro, e o cliente não fica sem caminho até o WhatsApp.
  - **Acessibilidade:** a conversa funciona só com o teclado; o contêiner das mensagens tem `role="log"` e existe antes da primeira mensagem; as mensagens novas são anunciadas a leitores de tela, o "digitando" não; os chips são botões com rótulo; o foco volta ao campo de texto depois de cada envio; o "digitando" respeita `prefers-reduced-motion`, e o atraso é configurável para os testes.
- **Casos de erro:**
  - Resposta vazia: o assistente pede de novo, sem perder as respostas anteriores.
  - Texto acima do limite: o campo para no limite e mostra quantos caracteres restam; o contador não é anunciado a cada tecla.
  - Celular sem WhatsApp instalado ou computador: o link abre o WhatsApp Web ou a página do WhatsApp, e a alternativa por e-mail continua visível.
  - JavaScript desligado: os botões levam à seção de contato, com o link do WhatsApp e o e-mail.
  - Área de transferência negada: o botão "copiar" mostra o e-mail selecionável e a mensagem "copie manualmente".
  - Motor recusa ou demora mais de 8 segundos: a interface cai para o roteiro.
  - Serviço pré-escolhido desconhecido: é ignorado, e a pergunta 1 aparece sem resposta.
- **Critérios de sucesso:**
  - Tarefa (a), contato e caminho sem JavaScript:
    - [ ] `[auto]` Sem JavaScript, os botões de orçamento levam à seção de contato, com o link do WhatsApp e o e-mail em texto.
    - [ ] `[auto]` "Copiar e-mail" copia o endereço e confirma com uma mensagem anunciada a leitores de tela; com a permissão negada, aparece o e-mail selecionável com "copie manualmente".
    - [ ] `[auto]` O número não aparece no texto visível nem em `aria-label`, `title` ou `alt`, só no `href` (testado com o número da fixture em vários formatos).
  - Tarefa (b), interface e roteiro:
    - [ ] `[auto]` A conversa abre pelos três pontos; pelo botão de um serviço, a pergunta 1 já vem respondida; um serviço desconhecido no link é ignorado.
    - [ ] `[auto]` A interface mostra balões, "digitando", chips, campo de texto e recomeçar, em 360 px (sem rolagem horizontal) e no desktop; depois de recomeçar, nenhuma resposta anterior aparece.
    - [ ] `[auto]` Resposta vazia, ou só com espaços, faz o assistente pedir de novo, e as respostas anteriores continuam no resumo; colar 600 caracteres deixa 500.
    - [ ] `[auto]` A função de montagem gera uma URL do `wa.me` cujo parâmetro `text`, decodificado, é exatamente a mensagem montada, para textos com `& # ? + % =`, acentos, quebras de linha, emoji, `<img src=x onerror=…>` e 499 caracteres seguidos de um emoji; o `mailto:` também (assunto e corpo, sem destinatário extra injetado).
    - [ ] `[auto]` Texto com HTML aparece literal nos balões e no resumo, sem criar elemento nenhum.
    - [ ] `[auto]` Com textos sentinela no nome e na necessidade: até o clique de envio, nenhuma requisição, beacon ou WebSocket contém a sentinela (crua ou codificada), e a URL da página, o título e o armazenamento local nunca a contêm; controle positivo: a sentinela aparece no `text` do `wa.me`.
    - [ ] `[auto]` A conversa inteira, da abertura ao botão do WhatsApp, é feita só com o teclado; o foco fica no painel, Escape fecha e devolve o foco ao botão que abriu; o axe-core não acusa violação em nenhum estado (abertura, chips, texto, erro, resumo).
    - [ ] `[manual: Lead]` Um leitor de tela anuncia cada mensagem nova (VoiceOver no Safari do iOS e NVDA no Firefox), com registro na issue.
  - Tarefa (c), fronteira do motor:
    - [ ] `[auto]` Os componentes não importam o módulo do roteiro (regra de dependência no CI).
    - [ ] `[auto]` A mesma suíte de testes de componente passa com o motor de roteiro e com um motor falso.
    - [ ] `[auto]` Com o motor falso recusando ou demorando mais de 8 segundos, a interface cai para o roteiro e chega ao botão do WhatsApp; texto com HTML vindo do motor aparece literal.
- **Dependências:** R-02 e R-04 (a lista de serviços vem do conteúdo).
- **Telas:** botão de orçamento (topo, serviço e contato); a conversa (abertura, pergunta com chips, pergunta com texto livre, "digitando", erro, resumo final com o aviso); seção de contato com o e-mail e os estados copiado e erro ao copiar.
- **Peso:** valor alto (é a conversão e a filtragem do cliente); esforço G, dividido em três tarefas no plano: (a) contato e caminho sem JavaScript, (b) interface e roteiro, (c) fronteira do motor; risco médio. **Trilha Profundo:** o texto do cliente é entrada não confiável que chega ao HTML e a URLs, e a fronteira do motor vira o contrato com a IA.
- **Premissas:** que a Ivy usa um número de WhatsApp de trabalho (nunca o pessoal); o assistente de IA é construído e hospedado fora deste projeto.
- **Prioridade proposta:** 4, antes da vitrine de serviços, que abre a conversa.
- **Para o contrato futuro com a IA** (a fronteira desenhada agora já respeita): a chave da IA nunca chega ao navegador (a interface fala com um proxy próprio); CORS só para a origem do site; limites de taxa, de gasto, de tokens, de turnos e de tamanho, e verificação anti-robô antes da primeira chamada; prompt injection e saída do modelo tratadas como não confiáveis (sem ferramentas, sem segredos no prompt, saída como texto, links não clicáveis fora de uma lista permitida); o destino e a montagem da mensagem continuam na interface, a partir dos campos estruturados; retenção mínima, sem registrar o conteúdo em logs, retenção zero no provedor quando houver; recusa de assuntos fora do escopo e teste com prompts adversariais.
- **Fora do escopo:** o assistente de IA em si (modelo, prompt, servidor), a ligação da interface com ele (tarefa futura e Profunda: contrato da API, dados pessoais e entrada não confiável chegando a um servidor, com a aprovação da pessoa), guardar conversas, CRM, agendamento e atendimento humano em tempo real.

## R-14 · Vitrine de serviços

- **Necessidade:** "preciso me reconhecer em algum serviço para saber que a Ivy resolve o meu problema." Da entrevista de 2026-12-09: a pessoa escolheu apresentar os serviços como catálogo (opção B), com o formato a definir na interface.
- **História:** como dono ou gestor de um negócio, quero ver os serviços que a Ivy oferece, cada um com o que é, para quem serve e um exemplo, para achar o que preciso e pedir orçamento daquele serviço.
- **Regras de negócio:**
  - Cada serviço mostra um ícone ou uma animação, o nome, o que é em uma linha (até 90 caracteres, sem jargão), para quem serve (o tipo de negócio ou de problema) e, opcionalmente, um exemplo: a referência a um projeto do R-03, pelo identificador, mostrada como link para ele.
  - Cada serviço tem o próprio botão de pedir orçamento, que abre a conversa do R-06 com aquele serviço já escolhido.
  - Os serviços seguem a ordem definida no conteúdo. Não há preço (decisão da pessoa em 2026-12-09).
  - A primeira versão mostra de 3 a 6 serviços; fora dessa faixa, o build avisa. Quais são, a pessoa define no conteúdo; o projeto aceita qualquer serviço, conforme a demanda do cliente.
  - O formato visual da vitrine é do Designer, com aprovação da pessoa.
- **Casos de erro:**
  - Serviço sem exemplo: aparece sem o exemplo.
  - Exemplo apontando para um projeto inexistente: o build falha (R-04).
  - Nenhum serviço cadastrado: a seção e o item do menu somem, e o build avisa.
- **Critérios de sucesso:**
  - [ ] `[auto]` Cada serviço mostra nome, o que é, para quem serve e o exemplo, quando houver, nos dois idiomas; `[manual: pessoa]` o texto está sem jargão.
  - [ ] `[auto]` O botão de cada serviço abre a conversa com aquele serviço já escolhido.
  - [ ] `[auto]` A ordem segue a do conteúdo; com 2 ou 7 serviços, o build avisa.
  - [ ] `[auto]` Sem serviços, a seção e o item do menu não aparecem, e o build avisa.
- **Dependências:** R-04, R-02, R-06 e R-03 (para o exemplo).
- **Telas:** página inicial, vitrine de serviços (com e sem exemplo).
- **Peso:** valor alto (é onde o cliente se reconhece); esforço M; risco baixo.
- **Premissas:** nenhuma.
- **Prioridade proposta:** 5.
- **Fora do escopo:** preço, pacotes, página própria por serviço e loja.

## R-03 · Projetos como prova

- **Necessidade:** "preciso ver que a Ivy já resolveu problemas parecidos com o meu." Confirmado em 2026-12-09: hoje a autoridade vem dos projetos que a Ivy cria para compor o site.
- **História:** como dono ou gestor de um negócio, quero ver projetos com o problema que resolvem, o que foi feito e o resultado, para confiar que a Ivy entrega.
- **Regras de negócio:**
  - Cada projeto mostra título, o problema de negócio que resolve (até 240 caracteres, sem jargão), o que foi feito, o resultado ou o ganho esperado (o problema e o resultado em uma linha cada na página), uma mídia (vídeo curto ou imagem, a decidir no desenho) com texto alternativo nos dois idiomas e o link para ver funcionando, quando existir. As tecnologias aparecem em segundo plano.
  - Cada projeto tem um tipo obrigatório: `proprio` (criado pela Ivy para demonstrar o serviço) ou `cliente`. O rótulo do tipo aparece no projeto. Projeto próprio nunca aparece como de cliente.
  - Projeto de cliente com resultado, depoimento ou nome do cliente exige o registro da autorização (data e forma); sem ele, o build falha.
  - A ordem é: destaques primeiro, depois do mais recente ao mais antigo; no empate, pelo título.
  - A primeira versão mostra de 2 a 6 projetos; fora dessa faixa, o build avisa.
- **Casos de erro:**
  - Projeto sem link de demonstração: aparece sem o botão.
  - Nenhum projeto cadastrado: a seção e o item do menu somem, sem título vazio.
- **Critérios de sucesso:**
  - [ ] `[auto]` Cada projeto mostra título, problema, o que foi feito, resultado, imagem com texto alternativo e o rótulo do tipo, nos dois idiomas; `[manual: pessoa]` o texto está sem jargão.
  - [ ] `[auto]` Um projeto de cliente com resultado ou nome e sem o registro de autorização faz o build falhar.
  - [ ] `[auto]` A ordem é: destaques primeiro, depois do mais recente ao mais antigo, com desempate pelo título.
  - [ ] `[auto]` Projeto sem demonstração não mostra o botão; sem projetos, a seção e o item do menu não aparecem.
- **Dependências:** R-04 e R-02.
- **Telas:** página inicial, seção de projetos (próprio e de cliente, com e sem demonstração).
- **Peso:** valor alto (é a prova principal); esforço M; risco baixo.
- **Premissas:** que a primeira versão sai com os projetos que a Ivy tiver prontos; os novos são construídos à parte e entram pelo R-04.
- **Prioridade proposta:** 6.
- **Fora do escopo:** página de detalhe por projeto (estudo de caso longo), filtros e busca. Ficam para uma versão futura.

## R-17 · Para quem eu trabalho

- **Necessidade:** "quero ver num relance se a Ivy atende um negócio como o meu." Decisão da pessoa em 2026-12-10 (no lugar do "antes e depois", que ela recusou).
- **História:** como dono ou gestor de um negócio, quero reconhecer o meu tipo de negócio logo depois do topo, para saber que estou no lugar certo.
- **Regras de negócio:**
  - Uma faixa animada mostra tipos de negócio atendidos (por exemplo clínicas, lojas, escritórios, restaurantes e prestadores de serviço), cada um com imagem e um nome curto.
  - A lista vem do conteúdo (R-04), nos dois idiomas. É uma lista de tipos de negócio, nunca de clientes: nenhum nome ou logo de cliente aparece aqui.
  - A faixa pausa no hover, no foco e num botão "pausar" (WCAG 2.2.2); com `prefers-reduced-motion`, fica parada e rola à mão.
- **Casos de erro:** lista vazia: a seção some. Imagem ausente: o item aparece só com o nome.
- **Critérios de sucesso:**
  - [ ] `[auto]` A faixa mostra os tipos do conteúdo, nos dois idiomas, com imagem e texto alternativo.
  - [ ] `[auto]` A faixa para no hover, no foco e no botão "pausar"; com reduced-motion, não se move.
  - [ ] `[auto]` Com a lista vazia, a seção não aparece.
- **Dependências:** R-02 e R-04.
- **Telas:** página inicial, faixa "para quem eu trabalho" (em movimento, pausada e com reduced-motion).
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** que as imagens sejam de banco de imagens com licença de uso ou próprias.
- **Prioridade proposta:** 7.
- **Fora do escopo:** página por segmento.

## R-18 · Como eu trabalho

- **Necessidade:** "tenho receio de contratar alguém de tecnologia sem saber como vai ser." Aprovado pela pessoa em 2026-12-10.
- **História:** como dono ou gestor de um negócio, quero ver em poucos passos como o trabalho acontece, para contratar com segurança.
- **Regras de negócio:**
  - Quatro passos de uma palavra cada, com animação: conversa, proposta, construção, entrega. Uma linha curta de apoio por passo, no máximo.
  - Os passos vêm do conteúdo (R-04), nos dois idiomas.
- **Casos de erro:** nenhum próprio; o conteúdo segue a validação do R-04.
- **Critérios de sucesso:**
  - [ ] `[auto]` Os quatro passos aparecem na ordem do conteúdo, nos dois idiomas.
  - [ ] `[auto]` Com reduced-motion, os passos aparecem prontos, sem animação.
- **Dependências:** R-02 e R-04.
- **Telas:** página inicial, seção "como eu trabalho".
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** nenhuma.
- **Prioridade proposta:** 8.
- **Fora do escopo:** prazos e preços por etapa.

## R-19 · Sobre mim

- **Necessidade:** "quero saber quem está por trás do trabalho antes de chamar." Aprovado pela pessoa em 2026-12-10.
- **História:** como dono ou gestor de um negócio, quero ver quem é a Ivy, para confiar numa pessoa, não num anúncio.
- **Regras de negócio:**
  - Uma foto ou um vídeo da Ivy (o formato se decide no desenho) e uma frase curta, nos dois idiomas, vindos do conteúdo (R-04).
  - O vídeo, se houver, segue a regra de mídia da página; se tiver fala, tem legenda nos dois idiomas.
- **Casos de erro:** mídia ausente: a seção aparece só com a frase.
- **Critérios de sucesso:**
  - [ ] `[auto]` A mídia e a frase aparecem nos dois idiomas, com texto alternativo; sem mídia, só a frase.
  - [ ] `[manual: pessoa]` A foto ou o vídeo e a frase foram aprovados por ela.
- **Dependências:** R-02 e R-04.
- **Telas:** página inicial, seção "sobre mim" (com foto e com vídeo).
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** que a pessoa fornece a foto ou grava o vídeo.
- **Prioridade proposta:** 9.
- **Fora do escopo:** biografia longa e linha do tempo.

## R-16 · Aviso de privacidade

- **Necessidade:** "quero saber o que acontece com o que eu escrevo na conversa." Decisão da pessoa em 2026-12-09: a conversa coleta nome, negócio e necessidade para a Ivy responder, e ela é a responsável por esses dados quando chegam ao WhatsApp e ao e-mail dela (LGPD).
- **História:** como cliente, quero ler, em poucas linhas, quem recebe os meus dados, para quê e como pedir a exclusão, para confiar antes de mandar o pedido.
- **Regras de negócio:**
  - Um aviso curto, nos dois idiomas, diz: quem recebe os dados (a Ivy); para quê (responder o pedido de orçamento); por onde passam (o WhatsApp, da Meta, ou o e-mail do cliente); por quanto tempo a Ivy os guarda; como pedir a exclusão (pelo e-mail profissional); que o site não guarda as respostas; e que a medição não usa cookies e não recebe as respostas.
  - O aviso fica no rodapé de toda página e é citado antes do botão de envio da conversa (R-06).
  - O texto vem do conteúdo (R-04) e é aprovado pela pessoa. Quando a IA entrar, o aviso cresce (operador externo, transferência internacional, retenção e não uso para treino) na tarefa da ligação.
- **Casos de erro:** aviso faltando num idioma: o build falha (R-02).
- **Critérios de sucesso:**
  - [ ] `[auto]` O link do aviso está no rodapé, nos dois idiomas, e no resumo final da conversa.
  - [ ] `[manual: pessoa]` O texto cobre os sete pontos acima e foi aprovado por ela.
- **Dependências:** R-02, R-04 e R-06.
- **Telas:** rodapé e o aviso (seção ou página curta, a critério do Designer).
- **Peso:** valor alto (confiança e obrigação legal); esforço P; risco médio (dados pessoais).
- **Premissas:** que o prazo de guarda e a forma de exclusão são definidos pela pessoa. O texto não é parecer jurídico.
- **Prioridade proposta:** 10, antes de o site ir ao ar.
- **Fora do escopo:** banner de cookies (não há cookies) e termos de uso.

## R-07 · Prévia ao compartilhar o link

- **Necessidade:** "quando o link aparece no WhatsApp ou no Instagram, ele precisa parecer profissional." Ligada aos canais confirmados em 2026-12-09.
- **História:** como cliente que recebeu o link, quero ver o nome, o que a Ivy faz e uma imagem na prévia, para confiar antes de abrir.
- **Regras de negócio:**
  - Cada idioma tem título, descrição e imagem de prévia próprios (Open Graph e Twitter Card), com URLs absolutas montadas a partir do endereço do site na configuração (muda com o R-15).
  - A imagem tem 1200 × 630 e até 300 KB, porque o WhatsApp costuma não mostrar imagens grandes.
  - A página tem título e descrição para buscadores nos dois idiomas, e os dois idiomas se declaram como alternativos um do outro, com `x-default`.
- **Casos de erro:** imagem de prévia ausente: a prévia sai só com título e descrição, sem imagem quebrada.
- **Critérios de sucesso:**
  - [ ] `[auto]` O HTML gerado de `/pt` e `/en` tem `og:title`, `og:description`, `og:image` (URL absoluta `https`), `og:locale` e `twitter:card` certos; a imagem existe, mede 1200 × 630 e tem até 300 KB.
  - [ ] `[auto]` As duas páginas declaram uma à outra (e `x-default`) com URLs absolutas.
  - [ ] `[auto]` Sem imagem no conteúdo, não há `og:image`.
  - [ ] `[manual: Lead]` Depois da publicação no domínio próprio, um validador de Open Graph e uma conversa do WhatsApp mostram a prévia certa.
- **Dependências:** R-02; a conferência manual depende do R-15.
- **Telas:** imagem de prévia, nos dois idiomas.
- **Peso:** valor médio; esforço P; risco baixo.
- **Premissas:** nenhuma.
- **Prioridade proposta:** 11, barato e visto antes de qualquer clique.
- **Fora do escopo:** estratégia de SEO além do básico (SEO local pode entrar numa versão futura).

## R-15 · Domínio próprio

- **Necessidade:** "um endereço próprio passa mais confiança a quem vai me contratar." Decisão da pessoa em 2026-12-09.
- **História:** como cliente, quero acessar o site por um endereço com o nome da Ivy, para reconhecer que é profissional.
- **Regras de negócio:**
  - O site responde no domínio próprio, com HTTPS. O endereço com e sem `www` e o endereço gratuito da hospedagem, se existir, levam ao endereço principal, mantendo o caminho.
  - O domínio tem custo anual. O nome, o registrador e a hospedagem são escolhidos na spec, com os preços, e aprovados pela pessoa. A pessoa registra o domínio na conta dela; nenhuma sessão compra nem configura conta.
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
- **Prioridade proposta:** 12, quando o site estiver pronto para ir ao ar.
- **Fora do escopo:** e-mail no domínio próprio (pode vir depois, e aí SPF, DMARC e MX mudam).

## R-10 · Medir visitas

- **Necessidade:** "preciso saber se o site traz pedidos de orçamento." Confirmado em 2026-12-09. Em 2026-12-11, na spec, a pessoa escolheu medir **só as visitas**, sem eventos da conversa, com uma ferramenta gratuita. Os pedidos de orçamento continuam contados por ela no WhatsApp e no e-mail.
- **História:** como dona do site, quero ver quantas visitas o site teve, por página e por idioma, para acompanhar o alcance ao lado dos pedidos que recebo.
- **Regras de negócio:**
  - A ferramenta é o Cloudflare Web Analytics (gratuito, na mesma conta da hospedagem). A medição não usa cookies nem guarda dados pessoais de quem visita, e por isso dispensa o aviso de cookies.
  - Mede visitas por página; o idioma sai do caminho (`/pt` ou `/en`).
  - Nenhum evento da conversa é enviado: nem abertura, nem passo, nem clique em enviar, nem o conteúdo das respostas, nem a URL do `wa.me` ou do `mailto:`.
  - O script da ferramenta entra só na produção, por um arquivo externo (sem script em linha), com o domínio dele na CSP; o identificador público do site vem da configuração da hospedagem.
- **Casos de erro:** visitante com bloqueador de anúncios, script que não carrega ou que lança erro: a medição não acontece, e o site funciona igual.
- **Critérios de sucesso:**
  - [ ] `[auto]` Com a conversa completa e o botão de envio clicado, nenhuma requisição vai a outro destino além dos arquivos do próprio site e do script da medição; nenhuma requisição contém os textos sentinela das respostas, em nenhuma codificação.
  - [ ] `[auto]` Depois da conversa completa, não há cookie nem identificador de medição no armazenamento local.
  - [ ] `[auto]` Com o script de medição bloqueado ou lançando erro, a suíte da conversa passa.
  - [ ] `[auto]` O script de medição aparece só no build de produção e nunca em linha.
  - [ ] `[manual: pessoa]` As visitas aparecem no painel da Cloudflare em até 24 horas, por página.
- **Dependências:** a hospedagem na Cloudflare (spec).
- **Telas:** sem interface.
- **Peso:** valor médio; esforço P; risco baixo (script de terceiro na página, sem dado da conversa). **Trilha Profundo:** script de terceiro e dados de visitantes.
- **Premissas:** que o Cloudflare Web Analytics funciona sem cookies num site servido pelos Workers. Confirmar na documentação oficial na tarefa.
- **Prioridade proposta:** 13, depois que o site já está no ar.
- **Fora do escopo:** eventos da conversa (abertura, passo, envio e desistência por passo): voltam como requisito novo se a pessoa quiser saber onde o cliente desiste; mapa de calor, gravação de sessão e contagem de vendas fechadas.

---

## Objetivo, sinais e métricas

- **Objetivo:** construir a autoridade da Ivy como quem resolve problemas de negócio com software, para que negócios pequenos e médios peçam orçamento.
- **Sinais:** clientes chegam dizendo que viram o site ou um projeto; pedidos de orçamento citam um serviço da vitrine.
- **Métricas:** pedidos de orçamento recebidos por mês, contados pela Ivy no WhatsApp e no e-mail (a métrica de sucesso). De apoio: visitas por página e por idioma (R-10). Orçamentos fechados ficam com a pessoa. Desempenho e acessibilidade viram metas no `CONSTRAINTS.md`.

## Para a spec e o `CONSTRAINTS.md`

Da revisão do security-auditor no PR #8, para virar meta verificável:
- CSP restrita (sem `unsafe-inline` em `script-src`; `connect-src` só para a medição e, depois, para o proxy da IA), HSTS (R-15), `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin` e `frame-ancestors 'none'`.
- Redirecionamentos só para caminhos fixos (R-02).
- O número de WhatsApp entra pela configuração da hospedagem (R-04); a spec define o nome da variável e como o build falha sem ela.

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
8. **Conversa com IA:** o assistente de IA é construído fora deste projeto. Aqui se constrói só a interface do chat, em modo roteirizado (perguntas fixas, nada sai do navegador antes do envio) até a IA ficar pronta. A ligação com a IA é uma tarefa futura e Profunda.
9. **Sem preço no site** e **site pessoal**, com o nome dela, não como estúdio. **R-11 (habilidades e stack) sai.**
10. **E-mail profissional em texto** na seção de contato, com "copiar e-mail".
11. **Número de WhatsApp fora do repositório:** entra pela configuração da publicação, para não ficar no histórico público do Git.
12. **Idioma padrão de reserva:** português.
13. **Aviso de privacidade (R-16):** entra.

**2026-12-10:**
14. **Posicionamento em engenharia de software, com serviços variados de software**; sites são só um deles. O site não se apresenta como de web designer.
15. **Título "Software Engineer"**, igual nos dois idiomas (substitui "Engenheiro de Software", da mesma data).
16. **Identidade da Direção B · Pista dupla**, do Designer, escolhida e depois aprovada pela pessoa no Penpot (registro na issue #9).
17. **Pouco texto, mídia forte:** imagens, animações e vídeo carregam a página; vídeo ou imagem no topo, nos projetos e no "sobre" se decide no desenho.
18. **Seções e ordem da página** como acima; o "antes e depois" sai e entra "para quem eu trabalho" (R-17); entram "como eu trabalho" (R-18) e "sobre mim" (R-19).
19. **Serviços da primeira versão:** sistemas sob medida; automação e integrações; aplicativos e sites; dados e IA.
20. **Conversa:** interface de chat no padrão dos assistentes de IA (como o Claude), em modo roteirizado, com animações de abertura, fechamento e mensagens definidas pelo Designer; a IA não entra agora.
21. **Fugir do comum:** o site não pode parecer de template; vale para o desenho e para a construção (regra no topo do documento).
22. **Mobile-first** no desenho e na construção.

**2026-12-11 (spec):**
23. **Hospedagem na Cloudflare** (Workers com arquivos estáticos, plano gratuito).
24. **Domínio `ivygabriel.com`**, no Cloudflare Registrar, registrado pela pessoa.
25. **Medição só de visitas**, com o Cloudflare Web Analytics, gratuito; os eventos da conversa saem do R-10.
26. **Stack Astro com TypeScript**, proposta pela Lead.

**2026-11-28 (versão anterior):** e-mail profissional definido e guardado só no conteúdo do site (continua valendo no R-06). As decisões sobre currículo, GitHub e freelance deixaram de valer com a retirada de R-05, R-09, R-12 e R-13.
