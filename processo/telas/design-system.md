# Design system: identidade de 2026-12-24

O catálogo da página que a pessoa aprovou inteira em 2026-12-24 e com que o site estreia. Com as capturas desta pasta e o `tokens.json`, ele é a fonte do desenho. Quando a captura e este texto discordam, vale o texto. A "Bancada" está em `historico-2026-12-24/`.

No mesmo dia, a pessoa aprovou o que faltava: 768, menu aberto, 404, imagem de prévia e estados. O desenho editável está no FigCraft, em três páginas do "Site Ivy Gabriel.figcraft": `D3 · Identidade`, `D3 · Telas` e `D3 · Estados`.

## Princípios (decisões da pessoa)

1. Nomes gigantes, círculos de cor e pouco texto. Pouco gradiente: só a sombra das peças em 3D.
2. 3D só onde faz falta: ilustrações dos projetos e medalha. Certificações é toda em 2D.
3. Um bot só, em todas as seções. Sem fala, sem símbolo, sem boca e sem botão de pausa.
4. A cor do bot acompanha o que se vê.
5. Bot parado nunca cobre texto nem botão.
6. Sem sons nesta versão.
7. Habilidades abre montada e legível; bagunçar é a ação do botão.

## Medida da página

- **`u`** é a unidade da composição. A partir de 1000 px, `min(0.85vw, 12.24px)`: tudo cresce junto até 1440 px e para. Em 1280, `u` = 10,88 px. Abaixo de 1000, é 1% da largura (`1vw`).
- **15% menor no computador** (decisão da pessoa em 2026-12-25, issue #236): a unidade era `min(1vw, 14.4px)` em toda largura. As capturas registradas continuam valendo na disposição; a partir de 1000 px, só a escala mudou. O que tem medida fixa em px ou rem (o botão principal, o texto corrido) não encolhe, o que tem mínimo para nele, e o menor texto continua com 12 px. O celular não mudou.
- **Uma quebra só, em 1000 px.** De 1000 para cima, a composição do desktop. Abaixo, uma coluna.
- **Margem lateral:** no desktop, a composição tem `93.75u` (1020 px em 1280) e fica no meio da tela: a margem é metade do que sobra (130 px em 1280); `clamp(20px, 5vw, 64px)` abaixo de 1000. O cabeçalho tem a mesma margem, mas, se sobrarem menos de 980 px entre as margens (até uns 1230 px de tela), a dele diminui, até `5vw`, para tudo ficar numa linha.
- **Respiro da seção:** `5u` em cima e `8u` embaixo; no celular, 64 e 120 px.
- Sem rolagem lateral em 360, 768 e 1280 (medido).

## Tokens

`tokens.json`, no mesmo formato do anterior: `primitivos`, `semantico/claro` e `movimento`. O teste `tokens-do-desenho` o compara com o código, e os dois mudam juntos.

### Cor

| Grupo | Valores |
|---|---|
| papel | 50 `#FBF7F0` página · 100 `#F4EDE2` rodapé e botão Menu · 150 `#EFE6DA` fundo do rosto no crachá · 200 `#E8DECF` borda do crachá · 400 `#CBBCA9` borda dos botões de categoria e caminho do mapa |
| branco | `#FFFFFF` crachá, texto sobre cobalto, verdete e tinta |
| tinta | 900 `#1B1613` texto · 500 `#655A51` texto secundário · 400 `#8A7E73` borda da pílula Contato |
| sinal | 500 `#F24A1D` laranja · 700 `#A82C0B` laranja de texto pequeno · 200 `#F9C9B6` |
| apoio | mostarda 400 `#F0B323` · cobalto 500 `#2D4FD1` e 200 `#B9C8F5` · verdete 600 `#1E7A57` e 200 `#BFE3D2` |

### Contraste (WCAG 2.2 AA)

Cada par de texto foi medido na página renderizada, em 360, 768 e 1280. Texto grande (24 px, ou 18,66 px em negrito) pede 3; o resto, 4,5.

| Texto / fundo | Contraste | Onde | Limite |
|---|---|---|---|
| tinta.900 / papel.50 | 16,80 | texto e nomes | |
| tinta.500 / papel.50 | 6,27 | texto secundário | |
| tinta.900 / papel.100 | 15,42 | rodapé, Menu | |
| tinta.500 / papel.100 | 5,76 | idioma no rodapé | |
| tinta.900 / branco · tinta.500 / branco | 17,94 · 6,70 | crachá | |
| branco / tinta.900 | 17,94 | botões escuros, contato no GitHub | |
| papel.50 / tinta.900 | 16,80 | botão "Derrubar letras", itens de IA | |
| tinta.900 / sinal.500 | 4,93 | botão principal, porta, fita, contato | |
| sinal.500 / tinta.900 | 4,93 | opção ligada do contato, abertura | |
| tinta.900 / mostarda.400 | 9,55 | itens, fita, contato no currículo | |
| branco / cobalto.500 | 6,67 | itens, porta, fita, contato no LinkedIn | |
| branco / verdete.600 | 5,28 | itens, fita | |
| tinta.900 / cobalto.200 · sinal.200 · verdete.200 | 10,80 · 12,01 · 12,93 | itens | |
| sinal.700 / papel.50 | 6,49 | `>` do prompt e barras `/` | |
| cobalto.500 / papel.50 | 6,24 | nome de projeto | |
| verdete.600 / papel.50 | 4,94 | nome de projeto, letra I | |
| **sinal.500 / papel.50** | **3,41** | IVY, IvyRisk, "com IA" | **só em texto grande**; o menor uso é 26 px, na frase de Quem constrói em 1000 px |
| **mostarda.400 / papel.50** | **1,76** | letra de "Quem constrói", título da categoria | **nunca sozinha**: leva contorno tinta.900 (16,80) |

Fora do texto, o limite é 3 para o que é preciso ver para usar ou entender:

| Par | Contraste | Regra |
|---|---|---|
| tinta.400 / papel.50 | 3,70 | borda da pílula Contato |
| papel.400 / papel.50 | 1,74 | só enfeite: a borda da categoria e o caminho do mapa não informam nada sozinhos; o texto do botão identifica o controle |
| cobalto.200, sinal.200 e verdete.200 / papel.50 | 1,56 · 1,40 · 1,30 | os itens claros e os de mostarda levam borda tinta.900 de 2 px |
| tinta.900 / cobalto.500 | 2,69 | o anel de foco sobre cobalto é branco (6,67) |

**Correções feitas para passar em AA, a menor de cada uma:**
1. As barras `/` do topo, de 12 e 16 px, vão de sinal.500 (3,41) a sinal.700 (6,49).
2. A letra mostarda de "Quem constrói" (1,76) ganha contorno tinta.900, de 1,5 px à vista no desktop e 0,8 px no celular: o mesmo tratamento que a mostarda já tem em Habilidades. A cor não muda.

### Letra

**Figtree**, variável, de 300 a 900, servida pelo site. A licença (OFL) precisa ser conferida no pacote que a base instalar. O prompt do topo e as tecnologias de cada projeto usam a letra de código do sistema: `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`. Essa pilha não é token: o conversor põe aspas em `ui-monospace`, e com aspas a palavra deixa de valer.

| Uso | Desktop | Celular | Peso · entreletra |
|---|---|---|---|
| IVY | `24.6u` (teto 301) | `47f` (150 em 360) | 900 · −0,045em |
| GABRIEL | `17.9u` (teto 219) | `24.4f` (78 em 360) | 900 · −0,045em |
| QUEM CONSTRÓI | `19.2u` | 65 em 360 | 900 |
| Nome do projeto | `7.6u` | largura útil / 9 (35,6) | 900 · −0,025em |
| Nome da porta | `10.6u` aberta, `7u` com as duas abertas | 49 | 900 · −0,055em |
| E-mail | o menor entre `9u` e a largura | o menor entre `11.4vw` e a largura | 900 · −0,055em |
| Título de seção (h2) | `clamp(30px, 3.4u, 48px)` | 34 (Projetos, 38) | 800 · −0,045em |
| Mensagem de "Quem constrói" | `3.1u` | 29 | 800 · −0,045em |
| Texto | 17, linha 1,55 | 17 | 400 |
| Botão | 16 | 16 | 700 |
| Menu | 14 | | 600 |
| Caixa alta (`caps`) | 12, +0,13em | 12 | 600 |

`f` é 1% da largura útil do celular: `(100vw − 2 × margem) / 100`.

**Conteúdo de outro tamanho.** O protótipo só tinha nomes curtos. No site:
- o e-mail cabe em uma linha: `min(9u, largura útil / (n × 0,52))`, com `n` = número de letras; `n` sai do conteúdo, no build; o 0,52 dá folga ao endereço com muitas letras largas, que com 0,5 quebrava em duas linhas;
- o nome de projeto comprido quebra antes do disco: no desktop, a largura máxima é a da lista menos `26u`;
- no celular, o disco começa abaixo da última linha do nome, com lugar para o bot inteiro.

### Espaço, raio e traço

- Espaço: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. O que faz parte da composição usa `u`.
- Raio: 8 foco · 14 aviso · 20 menu aberto · 28 e 40 cartões (portas no celular e no desktop) · 999 pílulas e botões.
- Traço: 1,5 pílula Contato · 2 itens e opções · 3 chão e foco · 4 contorno dos nomes vazados, com metade à vista (`paint-order: stroke fill`).

## Componentes

| Componente | Elemento | Medida e estados |
|---|---|---|
| Botão principal | `<button>` ou `<a>` | 50 px de altura (48 no topo, 46 em Habilidades), pílula. sinal.500 com tinta.900. Ao passar o mouse: tinta.900 com branco, sobe 2 px. Apertado: escala 0,97 |
| Botão escuro | `<button>` | tinta.900 com texto claro. "Derrubar letras" e "Montar tudo" |
| Pílula Contato | `<a href="#contato">` | 46 px, borda tinta.400, círculo laranja de 36 com a seta |
| Categoria | `<button aria-pressed>` | 44 px, borda papel.400. Ligada: a cor da categoria, com borda tinta.900 nas cores claras |
| Item de habilidade | `<li>` | 33 px em 1280 (29 no celular), na cor da categoria. É texto, não botão |
| Opção do contato | `<a>` ou `<button>` | `4.4u`, no mínimo 44 px: 48 em 1280 (52 no celular), borda de 2 px. Ligada: cores trocadas |
| Idioma | links PT e EN | 44 × 44, `aria-current` no atual, `lang` em cada um. O nome acessível começa pelo que está escrito ("PT, Português"): o axe acusou "Português" sozinho no protótipo |
| Link com seta | `<a>` | ↗ marca que sai do site. Abre na mesma aba, regra do projeto; o protótipo abre outra |
| Menu aberto | `<button aria-expanded>` e lista | até 999 px; ver "Menu" abaixo |
| Aviso | `<p role="status">` | fixo embaixo, a 24 px, tinta.900 com branco, raio 14 |

### Menu

- **Cabeçalho:** rola com a página, em todas as larguras (decisão da pessoa).
- **Leva a** Projetos, Habilidades, Experiência, Sobre mim e Contato. A seção vazia some do menu e da página. No desktop, Contato é a pílula à direita.
- **Até 999 px,** o botão Menu abre um painel branco: 8 px abaixo do botão, alinhado à margem, com 300 px de largura no máximo e raio 20. Cada linha tem a largura do painel e 48 px de altura; Contato fica por último, depois de um traço, com o círculo laranja.
- **Aberto,** o botão fica tinta.900 com branco e diz "Fechar". Escape fecha e devolve o foco ao botão; escolher um item também fecha.

- **Foco:** 3 px, afastado 4 px, tinta.900; sobre cobalto, verdete e tinta, branco. Dentro da porta, 10 px para dentro.
- **Alvo de toque:** tudo tem 44 px ou mais, menos LinkedIn e GitHub do topo (43) e "Ver a publicação" (40). Os três passam dos 24 do AA.
- Um elemento que só acende com o mouse acende também com o foco.

## O bot

Um componente só, com tamanho e cores por propriedade, e um módulo só para os olhos.

- **Corpo:** círculo chapado, com contorno papel.50 para se soltar do que estiver atrás. Em um `viewBox` de 200, raio 97 e contorno 6.
- **Olhos:** duas cápsulas desenhadas sobre uma esfera e projetadas, então viram com ela. Sem boca.
- **Cor dos olhos:** tinta.900 sobre sinal e mostarda; branco ou papel sobre cobalto, verdete e tinta.
- **Papéis:** Lead tinta.900 · Designer mostarda.400 · Builder cobalto.500 · Revisão verdete.600.
- **Olhar:** segue o ponteiro; no toque, o último ponto tocado; no teclado, o elemento com foco. Sem nada disso, olha para outro bot ou para a peça da seção.
- **Piscar:** cerca de 120 ms, a cada 2 a 5 s.
- **Parado** (movimento reduzido ou sem JavaScript): olhos à frente, sem piscar.
- **Leitor de tela:** enfeite, `aria-hidden`, sem foco. A exceção é o do rodapé, que faz parte do link "Voltar ao topo". No protótipo os bots do topo são botões; no site não são. Clicar neles ainda faz pular, só como brincadeira.
- **Exceção registrada:** não há botão de pausa (decisão da pessoa, R-38). Isso deixa de cumprir o critério 2.2.2 da WCAG. O ajuste "reduzir movimento" do aparelho para tudo.

| Seção | Tamanho | Cor |
|---|---|---|
| Topo | `6.8u` os três em volta, `4.8u` o do IVY; 60 e 46 px no celular | Designer, Builder, Revisão; Lead no IVY |
| Projetos | `5u`; 44 px | a do projeto aberto |
| Ecossistema | `4.6u`; 40 px | a do projeto de onde sai; Revisão no anel |
| Quem constrói | `8.6u`; 33 px | as quatro |
| Habilidades | `3.5u`; 36 px | a da categoria |
| Experiência | `6.4u`; 52 px | a da porta |
| Crachá | `8u` | sinal.500 |
| Certificações | `9.6u`; 50 px | a da fita |
| Contato | a seção inteira | a da opção |
| Rodapé | `17u`; 137 px | sinal, mostarda, cobalto e verdete, uma a cada pulinho |

## Seções

"Parado" vale para movimento reduzido **e** para a página sem JavaScript: é o HTML do build. Todo o conteúdo está lá e se lê.

### 1 · Topo (R-01)
- **Mostra:** estado e modalidade, menu, idioma, nome gigante, prompt, frase, currículo, LinkedIn, GitHub e o retrato redondo sobre um disco laranja. No celular, o botão Menu fica no lugar da lista.
- **Move:** a abertura é uma tela tinta com o nome, que se abre em círculo (650 ms de espera e 650 ms de abertura). Qualquer toque ou tecla a fecha. Ela cobre a primeira tela da página e rola com ela: quem recarrega longe do topo não a vê. Também não aparece com `#seção` no endereço. Depois, as letras sobem (700 ms, 45 ms entre uma e outra) e o prompt se digita (58 ms por letra).
- **Lente:** dentro de um círculo que segue o ponteiro, o nome fica só no contorno.
- **Bots:** três giram em volta do retrato (0,34 rad/s). O do IVY descansa de 4 a 7 s e atravessa o nome, de letra em letra.
- **Até 999 px,** o retrato vem antes do texto, sem modalidade e sem botão Contato no topo (decisão da pessoa em 2026-12-24). Por isso, em 360 × 640, a frase e o currículo ficam abaixo da dobra.
- **Sem currículo no idioma,** o botão some e nada entra no lugar: ficam LinkedIn e GitHub.
- **Parado:** sem abertura, prompt inteiro, lente fixa sobre o "VY".
- **h1:** o nome é um texto só para o leitor de tela; as letras separadas e a cópia vazada são `aria-hidden`.

### 2 · Projetos (R-03)
- **Mostra:** os nomes em lista. O aberto fica cheio, na cor dele; os outros, vazados. Embaixo do aberto: resumo, estado, tecnologias e código. Ao lado, o disco com a ilustração.
- **Estado:** "Em início", "Em construção", "Concluído" ou "Arquivado", com o ponto laranja.
- **Sem repositório,** "Código em breve" entra no lugar do link, em texto. Com demonstração, o link dela vem depois de "Código". Sem demonstração, nada aparece.
- **Tecnologia planejada:** leva "planejada" ao lado, na letra comum e em tinta.500.
- **Uso de IA:** nenhuma linha sobre isso nos projetos (decisão da pessoa em 2026-12-24).
- **De 1000 a uns 1170 px,** a frase em português não cabe ao lado do título e desce inteira, como no celular.
- **Em 768,** o nome usa a largura útil / 11,6, para caber numa linha.
- **Sem projetos,** somem a seção e o item do menu.
- **Padrão:** disclosure do APG, com `<button aria-expanded>` dentro do `<h3>`, e um aberto por vez.
- **Abre com** mouse (ao passar), toque, Enter e Espaço. ↑ e ↓ andam entre os nomes.
- **Move:** o detalhe abre em 500 ms, o disco anda em 600 ms com mola, a ilustração se monta em 850 ms, e o bot troca de cor.
- **Parado:** com movimento reduzido, a troca é direta. Sem JavaScript, os quatro detalhes ficam abertos; a captura mostra só o primeiro.

### 3 · Ecossistema (R-37)
- **Mostra:** IvyPay, IvyRisk, IvyBanking e IvyAIDevelopment, cada um com nome e frase, e o mapa dos quatro. A linha de abertura diz que a ligação é planejada.
- **Move:** a seção tem 440svh e a cena fica presa à tela enquanto se rola. A posição depende só da rolagem: rolar sempre avança, nos dois sentidos, e nunca é travada. Quem usa teclado passa direto, porque não há controle ali dentro.
- **Parado:** o mapa inteiro e as quatro frases em lista, em quatro colunas no desktop, duas em 768 e uma no celular. Nada fica preso à tela.
- **O estado parado vale também quando a viagem não cabe na tela:** janela com menos de 30em de altura (480 px com a letra em 16 px), ou em que uma frase sairia cortada ou o mapa ficaria pequeno demais. Se a janela muda de tamanho, a página confere de novo.
- **Com menos de dois projetos no caminho,** a seção some (R-37). **Com quatro ou mais,** fica só a lista, sem mapa e sem viagem: o desenho do mapa tem lugar para dois ou três.
- **Leitor de tela:** uma lista só, com as quatro paradas. O mapa é `aria-hidden`.

### 4 · Quem constrói (R-38)
- **Mostra:** o título gigante, a mensagem "Estou me adaptando ao fluxo de desenvolvimento com IA", "Os agentes executam, e quem decide sou eu", e os quatro bots com nome e verbo.
- **Move:** quatro letras caem (600 ms) e os bots as consertam em ordem: Lead, Designer, Builder, Revisão. O botão "Derrubar letras" recomeça.
- **Parado:** letras no lugar, quatro delas coloridas, sem botão.
- **Leitor de tela:** o h2 é "Quem constrói", sempre inteiro. As letras são `aria-hidden`.

### 5 · Habilidades (R-11)
- **Mostra:** as oito categorias e todos os itens, montados e legíveis ao abrir (decisão de 2026-12-24).
- **"Bagunçar"** solta os itens na caixa; o mesmo botão vira **"Montar tudo"**. Categoria sem item some.
- **Escolher uma categoria** põe o nome e os itens dela em destaque, em cima, e o bot pula para o botão. Escolher de novo monta tudo. No celular, os botões rolam de lado.
- **Move:** enquanto ninguém mexe, o bot passeia pelas categorias (1,7 s cada) sem mudar os itens.
- **Arrastar** um item é brincadeira. A alternativa são os botões: bagunçar, montar e escolher.
- **Parado:** a mesma grade, sem os botões de categoria e sem "Bagunçar". Em 768, uma linha por categoria: o nome à esquerda, em 200 px, e os itens à direita.
- **Sem nenhuma habilidade,** somem a seção e o item do menu.
- **Leitor de tela:** oito títulos com listas. A ordem não muda quando os itens caem.

### 6 · Experiência (R-05)
- **Mostra:** uma porta por experiência, com nome, cargo, período e de 1 a 4 itens. Cada linha que falta some.
- **Padrão:** `<button aria-expanded>` no `<h3>`. No desktop, uma porta aberta por vez; mouse, toque ou teclado trocam.
- **Move:** a porta cresce em 750 ms e o bot salta em 760 ms, mudando de cor no meio.
- **No celular,** todas abertas, uma sobre a outra; o bot vai para a que está sendo lida.
- **Parado:** todas abertas, lado a lado.
- **Uma experiência:** uma porta só, na largura toda. **Três:** a terceira é verdete.600, e o nome parado desce de `7u` para `4.6u` no desktop, para caber. Mais de três não foi desenhado.
- **Sem nenhuma,** somem a seção e o item do menu.
- **Fechada,** a porta corta o nome na borda. É desenho: o nome inteiro está no botão.

### 7 · Sobre mim (R-19)
- **Mostra:** o texto em até três parágrafos, o prêmio com a medalha e o crachá com as qualidades. Sem foto: ela fica no topo.
- **Move:** o crachá balança ao entrar na tela e pode ser puxado com o mouse. As qualidades acendem uma a uma (2,3 s).
- **Arrastar** o crachá é só enfeite e não faz nada; por isso não tem alternativa nem foco.
- **Sem prêmio,** o texto fica sozinho ao lado do crachá. **Sem qualidades,** o crachá fica só com o rosto, o nome e o título.
- **Parado:** crachá reto, com a primeira qualidade acesa.
- **Leitor de tela:** as qualidades são uma lista.

### 8 · Certificações (R-19)
- **Mostra:** emissor, total de horas e uma fita por grupo, com os temas em texto.
- **Move:** quando a seção entra, cada bot desenrola a sua fita (1,5 s, 230 ms entre elas). Depois, um deles pula a cada 1,9 s.
- **Sem certificações,** a seção some, e Sobre mim encosta em Contato.
- **Parado:** as fitas inteiras. No site, elas já nascem abertas no HTML e só se enrolam se a seção ainda estiver fora da tela, para nenhum tema sumir de quem já lê.

### 9 · Contato (R-06)
- **Mostra:** a seção inteira é um rosto, com o e-mail na testa e quatro opções: copiar e-mail, currículo, LinkedIn e GitHub.
- **Cor:** segue a opção com mouse ou foco. Copiar, sinal.500; currículo, mostarda.400; LinkedIn, cobalto.500; GitHub, tinta.900. A cor nunca é a única informação: a opção ligada também troca de preenchimento.
- **Move:** a cor troca em 260 ms, o rosto sobe em 760 ms na entrada, e os olhos vão para a opção.
- **Copiar** avisa em `role="status"`: "E-mail copiado." ou "Não deu para copiar. Copie manualmente: o e-mail já está selecionado." No erro, o e-mail fica selecionado. Em inglês valem os textos de `src/idiomas/en.ts`.
- **Sem currículo no idioma,** a opção some. No celular, "Copiar e-mail" passa a ocupar a linha toda, para as três fecharem a grade.
- **Parado:** laranja, olhos à frente. A cor ainda troca, sem transição.
- **Sem JavaScript,** "Copiar e-mail" some; o e-mail é um link `mailto:`.

### 10 · Rodapé (R-06)
- **Mostra:** nome, título, e-mail, LinkedIn, GitHub, idioma e o bot sobre "Voltar ao topo".
- **O link é** `<a href="#topo">`, com o bot dentro. Rolagem e foco vão ao h1 (`tabindex="-1"`), com ou sem JavaScript.
- **Move:** o bot dá um pulinho a cada 2,3 s e troca de cor. Ao escolher, ele se abaixa, decola e sobe com a página em 1,3 s, passando pelas quatro cores. Com o ponteiro ou o foco no link, os pulinhos param. Rolar, tocar ou apertar uma tecla cancela a subida.
- **Parado:** bot em sinal.500, e o salto é direto.

## Fora da página

### 404 (R-30)
- **Mostra:** 404 em letra gigante, com o bot laranja no lugar do zero, olhando para o texto; "Esta página não existe.", uma frase, "Voltar ao início" e "Ver os projetos". Em cima, IVY e o idioma, sem menu.
- **Não se move** e funciona sem JavaScript. O 404 desenhado é `aria-hidden`; o h1 é a frase.
- **Sem projetos,** o link até eles some.

### Imagem de prévia (R-07)
- 1200 × 630, uma por idioma: IVY, GABRIEL, três bots, o título e a linha com nível, tecnologias e modalidade. Sem foto e sem endereço.
- A captura mostra o desenho; a imagem do site sai do comando do projeto, com o texto do conteúdo.

## O que a base precisa saber

- **Nada em linha.** O protótipo usa `style=` e scripts no HTML. No site, as posições entram por propriedades CSS, no navegador, e a CSP não muda.
- **O JavaScript do protótipo tem cerca de 49 KB** com todas as seções. No site, só topo, menu e carregador entram na abertura; cada seção é uma ilha.
- **Tudo para** fora da tela e com a aba escondida.
- **A confirmar em execução:** teclado e leitor de tela em cada padrão, foco depois de "Voltar ao topo", zoom de 200% e contraste forçado. Nada disso se confere no desenho.

## Conferência

Na cópia de registro, com movimento e com movimento reduzido, em 360 e 1280: o axe (`wcag2a` a `wcag22aa`) acusou só o nome acessível de PT e EN, já corrigido na regra do componente Idioma acima. O contraste foi medido por um script próprio, em 360, 768 e 1280.

Nas telas que vieram depois (menu, 404 e estados), parado e nas larguras de cada captura: axe sem violação nova, sem rolagem lateral, e o menu percorrido pelo teclado. Leitor de tela, zoom de 200% e contraste forçado ainda não foram testados; ficam para a construção.
