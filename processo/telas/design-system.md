# Design system: identidade "Bancada"

O catálogo da identidade que a pessoa aprovou em 2026-12-19, na sessão da Lead. Com as capturas desta pasta e o `tokens.json`, ele é a fonte do desenho. O código segue este registro. Mudança de desenho começa no Penpot e aqui, antes do código.

- **Original:** arquivo "New File 8" no Penpot, página "Identidade · v1" ([abrir](https://design.penpot.app/?screen=workspace&team-id=42288968-6e5e-808d-8008-f7ae72f29cd1&file-id=d8b5dc91-8a10-80c6-8009-1b37539607a2&page-id=e9ede83f-f783-80c0-8009-1eeaf8727662)).
- **A direção numa frase:** o portfólio é um sistema montado à mão em papel claro, com tinta quente e um único sinal laranja-avermelhado para o que liga e age. O nome gigante é a placa da máquina, e os bots são feitos das mesmas peças.
- **Telas:** ainda não registradas. Vêm na próxima sessão do Designer, dentro desta identidade.
- **Textos de exemplo:** as falas, rotas e eventos das pranchetas são de desenho. O conteúdo real vem da pessoa (T18).

## Decisões da aprovação (2026-12-19)

**Da pessoa:**
1. Identidade "Bancada" aprovada: cores, letras, nome gigante com avatar, bots, componentes e movimento.
2. Peças do sistema: fica a v2, com ícones próprios e pouco texto. A v1 fica no Penpot como histórico, marcada "substituída pela v2".
3. Os bots trabalham nas peças: carregam a peça até a porta, encaixam, a Revisão confere com a lupa e a linha liga.
4. Avatar: a pessoa mandou a foto. Ela está só no Penpot, na prancheta 03, e entra no repositório depois da verificação de dados pessoais (T04, issue #55). Até lá, as capturas mostram o marcador "avatar a definir". O recorte fino do contorno (remoção do fundo) fica para o conteúdo real (T18).

**Do Designer, dentro da identidade:**
- Som, pausa e link não têm variante desativada: o R-39 e o R-01 mandam esconder o que falta, e não mostrar desativado.
- A escala da prancheta 02 diz 88 px para o nome no celular, igual ao token `tamanho.nome.celular`.
- Os quadros da prancheta 05 mostram os bots em escala reduzida. No site, o tamanho segue a prancheta 04.

## Tokens

Os valores estão em `tokens.json`, no formato DTCG que o Penpot exporta e importa: o conjunto `primitivos` (52 tokens), o conjunto `semantico/claro` (35) e o tema `modo/claro`. O código usa os semânticos; os primitivos só alimentam os semânticos. Não há tema escuro nesta versão (fica para depois da primeira publicação).

### Cor

| Família | Primitivos |
|---|---|
| papel | 50 `#FBF7F0` · 100 `#F4EDE2` · 200 `#E8DECF` · 300 `#D6C9B6` |
| tinta | 900 `#1B1613` · 700 `#3B332D` · 500 `#655A51` · 400 `#8A7E73` |
| sinal | 100 `#FFE2D6` · 300 `#FF9A78` · 500 `#F24A1D` · 600 `#D63A10` · 700 `#A82C0B` |
| apoio | mostarda 400 `#F0B323` e 700 `#7A5300` · cobalto 100 `#DCE3FB` e 500 `#2D4FD1` · verdete 100 `#D5EDE2` e 600 `#1E7A57` · ok 700 `#1C6B45` · erro 700 `#A3123A` |

| Semântico | Aponta para | Uso |
|---|---|---|
| `texto.principal` | tinta.900 | texto corrido e títulos |
| `texto.secundario` | tinta.500 | apoio, legendas |
| `texto.inverso` | papel.50 | texto sobre superfície escura |
| `texto.link` | tinta.900 | link (o sublinhado é sinal.500) |
| `texto.destaque` | sinal.700 | palavra em destaque no texto |
| `texto.desativado` | tinta.400 | só no botão desativado |
| `superficie.pagina` · `peca` · `recuo` · `escura` | papel.50 · papel.100 · papel.200 · tinta.900 | fundo, peça, área recuada, faixa escura |
| `borda.forte` · `suave` · `linha` | tinta.900 · tinta.400 · papel.300 | contorno, borda leve, fio decorativo |
| `acao.principal.fundo` · `texto` | sinal.500 · tinta.900 | botão principal |
| `acao.principal.fundo-ativo` · `texto-ativo` | tinta.900 · papel.50 | botão principal pressionado |
| `acao.secundaria.borda` · `texto` | tinta.900 · tinta.900 | botão secundário |
| `acao.desativada.fundo` · `texto` | papel.200 · tinta.400 | botão desativado |
| `acao.foco` · `acao.foco-no-escuro` | tinta.900 · sinal.300 | anel de foco no claro e no escuro |
| `destaque.sinal` · `fundo` · `linha-ligada` · `linha-solta` | sinal.500 · sinal.100 · sinal.500 · tinta.400 | ligação, etiqueta, linha ligada, linha solta |
| `estado.ok` · `erro` · `atencao` · `info` | ok.700 · erro.700 · mostarda.700 · cobalto.500 | selos 201, 402, 500 e informação |
| `bot.lead` · `designer` · `builder` · `revisao` | sinal.500 · mostarda.400 · cobalto.500 · verdete.600 | corpo de cada bot |

**Regra:** nenhuma informação só pela cor. Estado, bot e ligação sempre levam forma, ícone ou texto junto.

### Letras

| Uso | Fonte | Licença | Pesos |
|---|---|---|---|
| Nome gigante e títulos (`fonte.nome`) | Bricolage Grotesque | SIL Open Font License 1.1 | 800 no nome e nas seções, 700 nos subtítulos |
| Texto e interface (`fonte.texto`) | Atkinson Hyperlegible Next (Braille Institute) | SIL Open Font License 1.1 | 400 e 700 |

As duas são servidas pelo próprio site, como manda a spec.

| Nível | Celular | Desktop | Entrelinha |
|---|---|---|---|
| nome (h1) | 88 | 232 | 0,86 · espaçamento −3% |
| seção (h2) | 39 | 49 | 1,05 |
| subtítulo (h3) | 25 | 31 | 1,1 |
| destaque | 20 | 25 | 1,2 |
| corpo | 16 | 20 | 1,5 |
| fala do bot | 16 | 16 | 1,4 |
| rótulo (caixa alta) | 13 | 13 | 1,3 · espaçamento +1,5 |

A escala tem razão 1,25 a partir de 16 px (`tamanho.1` a `tamanho.7`: 13, 16, 20, 25, 31, 39, 49). O nome fica fora da escala (`tamanho.nome.celular` e `tamanho.nome.desktop`). Não se pula nível de título.

### Espaço, raio e traço

- **Espaço:** uma escala só, base 4 px: `espaco.1` a `espaco.10` = 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- **Raio:** `raio.0` (0, padrão: cantos retos), `raio.1` (4, peças e cartões), `raio.pilula` (999, chips de projeto).
- **Traço:** `traco.fino` 1,5 (linha solta, borda leve), `traco.medio` 2 (contorno de peça), `traco.forte` 3 (linha ligada, anel de foco).

## Contraste calculado

WCAG 2.2, pela fórmula de luminância relativa.

| Par | Contraste | Nível |
|---|---|---|
| `texto.principal` · `superficie.pagina` | 16,80 | AAA |
| `texto.principal` · `superficie.peca` | 15,42 | AAA |
| `texto.secundario` · `superficie.pagina` | 6,27 | AA |
| `texto.secundario` · `superficie.recuo` | 5,03 | AA |
| `texto.destaque` · `superficie.pagina` | 6,49 | AA |
| `texto.inverso` · `superficie.escura` | 16,80 | AAA |
| sinal.300 · `superficie.escura` | 8,67 | AAA |
| botão principal: tinta.900 · sinal.500 | 4,93 | AA |
| botão principal pressionado: papel.50 · tinta.900 | 16,80 | AAA |
| botão secundário: texto e borda tinta.900 · papel.50 | 16,80 | AAA |
| `estado.ok` · `superficie.pagina` | 6,07 | AA |
| `estado.erro` · `superficie.pagina` | 7,27 | AAA |
| `estado.atencao` · `superficie.pagina` | 6,42 | AA |
| `estado.info` · `superficie.pagina` | 6,24 | AA |
| etiqueta: tinta.900 · sinal.100 | 14,61 | AAA |
| texto · `bot.designer` | 9,55 | AAA |
| texto inverso · `bot.builder` | 6,24 | AA |
| texto inverso · `bot.revisao` | 4,94 | AA |
| selos: texto papel.50 sobre ok.700, erro.700 e mostarda.700 | 6,07 a 7,27 | AA |
| não texto: linha ligada, portas e anel (sinal.500) · página | 3,41 | ≥ 3:1 |
| não texto: borda suave e linha solta (tinta.400) · página | 3,70 | ≥ 3:1 |
| anel de foco no claro (tinta.900) e no escuro (sinal.300) | 16,80 e 8,67 | ≥ 3:1 |
| botão desativado: tinta.400 · papel.200 | 2,97 | isento (1.4.3) |

**Limites:** sinal.500 como texto só a partir de 24 px (3,41). Mostarda.400 nunca é texto (1,76) e vai sempre com contorno de tinta.

## Componentes

Todos com alvo de pelo menos 44 × 44 px. O foco é um anel de tinta de 3 px, afastado 3 px (sinal.300 no fundo escuro), só com teclado (`:focus-visible`), nunca removido e nunca coberto pelo cabeçalho.

| Componente | Variantes no Penpot | Elemento e padrão do APG | Regras |
|---|---|---|---|
| Botão principal | Estado: padrão, foco, pressionado, desativado | `<a>` quando leva a um lugar (currículo), `<button>` quando age; [Link](https://www.w3.org/WAI/ARIA/apg/patterns/link/) ou [Button](https://www.w3.org/WAI/ARIA/apg/patterns/button/) | 48 px de altura. Sinal.500 com sombra chapada de tinta; pressionado, a sombra some e o botão afunda 4 px. Uma ação principal por área. Desativado só para ação indisponível; o currículo que falta some (R-12). |
| Botão secundário | Estado: padrão, foco, pressionado, desativado | `<a>` ou `<button>`, como acima | Papel com contorno de tinta, sem sombra; pressionado, fundo papel.200. |
| Botão de som | Som: desligado, ligado × Estado: padrão, foco | `<button aria-pressed>`; [Button](https://www.w3.org/WAI/ARIA/apg/patterns/button/) de alternância | Nome acessível fixo "Som". Começa desligado. Sem áudio no navegador, o botão não aparece (R-39); por isso não tem variante desativada. |
| Botão de pausar o movimento | Movimento: em movimento, pausado × Estado: padrão, foco | `<button aria-pressed>`; [Button](https://www.w3.org/WAI/ARIA/apg/patterns/button/) de alternância | Nome fixo "Pausar o movimento"; o ícone troca, o nome não. Com menos movimento no aparelho, tudo fica parado e o botão continua lá, já pausado (WCAG 2.2.2). |
| Link | Estado: padrão, foco | `<a>`; [Link](https://www.w3.org/WAI/ARIA/apg/patterns/link/) | Sublinhado sinal.500 de 3 px (4 px no foco). Seta ↗ para sair do site, com `rel="noopener"`. O link que falta some (R-01); não há estado desativado. |
| Etiqueta "simulação" | uma | texto, não interativo | Marca laranja e a palavra. Sempre à vista na simulação (R-37). |
| Etiqueta "planejada" | uma | texto, não interativo | Contorno tracejado e a palavra. Marca cada integração que ainda não existe no código (R-37). |

## Nome gigante com avatar (prancheta 03)

- O nome é o h1, em Bricolage 800: 232 px no desktop, numa linha; 88 px no celular, em duas ("Ivy" e "Gabriel").
- O avatar fica atrás das letras, sobre um círculo de sinal.500, e olha por cima delas. Ele nunca cobre o nome, a vaga, o currículo ou o contato.
- Linhas finas de tinta.400 saem do nome, com uma porta de sinal depois do "l".
- As capturas mostram o marcador "avatar a definir". A foto real está só no Penpot até a T04.

## Bots (prancheta 04)

| Bot | Forma | Acessório | Cor |
|---|---|---|---|
| Lead | retângulo alto | bandeira | `bot.lead` |
| Designer | círculo | antena com losango | `bot.designer` |
| Builder | retângulo largo | plugue | `bot.builder` |
| Revisão | cúpula | lupa | `bot.revisao` |

- **Estados:** parado, andando, carregando uma peça e falando.
- **Tamanho:** 104 px de altura no desktop e 80 px no celular. A esclera tem sempre 16 px e a pupila 7 px.
- **Balão:** até 120 caracteres.
  - Abre ao escolher o bot (clique, toque, Enter ou Espaço) e fecha com Esc, com um clique fora ou ao escolher o bot de novo.
  - O bot é um `<button aria-expanded>` ([Disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/)), e o balão fica numa região `aria-live="polite"`.
  - A fala é escrita antes e é verdadeira. O balão abre para o lado com espaço livre e nunca cobre texto, link ou botão.
- **Olhos:** só a pupila se move, numa camada própria, até 4 px do centro.
  - Com mouse, olha para o ponteiro; com toque, para o último ponto tocado; com teclado, para o elemento com foco.
  - Pausado, com menos movimento ou sem JavaScript, olha para a frente.
  - Ao trabalhar, olha para a peça que encaixa.
- **Onde andam:** só sobre as linhas, em faixas sem texto. Nunca cobrem nome, vaga, currículo ou contato.

## Peças do sistema (prancheta 05 v2)

Cada peça se reconhece pela forma e pelo ícone. Dentro dela fica só o nome curto da tecnologia, num rótulo pequeno. Os ícones são próprios, sem logo oficial.

| Peça | Ícone | Rótulo | Nome acessível |
|---|---|---|---|
| Tela | formulário em miniatura | React | "Tela em React: formulário do pagamento fictício" |
| API | engrenagem | Spring | "API em Java com Spring Boot: recebe e valida o pagamento" |
| Banco | cilindro com linhas que se enchem | PostgreSQL | "Banco PostgreSQL: grava o pagamento" |
| Fila de eventos | esteira com pacotes | Fila | "Fila de eventos: leva o pagamento criado ao IvyRisk" |
| Autenticação | cadeado e chave | JWT | "Autenticação com token JWT: libera ou barra a requisição" |
| Cache | raio sobre uma pilha | Cache | "Cache: acelera a leitura do risco" |
| Logs | rolo de papel com marcadores | Logs | "Logs: registram cada passo, com o nível escrito" |
| Contêiner | contêiner | Docker | "Contêiner Docker: onde a API roda" |
| CI | esteira com marcas de conferido | CI | "CI: testa, gera o build e publica" |
| Requisição | envelope com selo | HTTP | "Requisição HTTP: o pagamento viaja e volta com o status" |

- **Estados pela forma:**
  - **solta:** contorno tracejado cinza, peça torta (−4°), portas ocas cinza;
  - **encaixando:** quase reta (−1,5°), portas ocas laranja, linha se desenhando, tracejada;
  - **ligada:** reta, portas cheias e linha contínua de sinal.500.
- **Selos de status:** ✓ 201 (`estado.ok`), ✕ 402 (`estado.erro`) e ! 500 (`estado.atencao`), sempre com cor, símbolo e número.
- **Linhas:** laranja é a rota do pagamento simulado; cinza tracejado é uma ligação de apoio. "Planejada" é palavra, não cor.
- **Fluxo do pagamento:** o pacote sai da tela e passa pelo cadeado. O IvyPay o põe na fila, e o IvyRisk carimba ✓ 201 ou ✕ 402. Aprovado, o IvyBanking enche uma linha do banco, e a resposta 201 volta à tela.
- **Os bots montam:**
  1. O Builder carrega a peça até a porta.
  2. O Designer a encaixa.
  3. A Revisão confere com a lupa.
  4. Só então o Lead liga a linha.
- **Versão em texto:** o fluxo tem uma lista ordenada (`<ol>`) sempre no HTML, ao lado da animação, que fica com `aria-hidden`. As integrações "planejada" levam a palavra também no texto.
- **Celular:** a coluna empilhada continua.
  - Cada peça vira um cartão de 60 px numa espinha à esquerda, com o rótulo ao lado.
  - Embaixo, a espinha dobra e vira a faixa dos bots, longe do texto.
  - Não há rolagem lateral.
- **Mapa proposto das seções (R-36), a decidir na sessão das telas:** topo → Tela, projetos → API, habilidades → Contêiner e CI, experiência → Logs, sobre mim → Autenticação, contato → Requisição e resposta (201).

## Movimento (prancheta 07)

| Efeito | Gatilho | Duração e curva | Sem movimento | JavaScript |
|---|---|---|---|---|
| 1 · O nome se monta | abertura da página, uma vez | 700 ms ao todo, 35 ms entre letras, `cubic-bezier(.16,1,.3,1)`; sobem 0,35 em, sem começar invisíveis | o nome aparece parado e inteiro | 0 KB, só CSS |
| 2 · O avatar espia | depois do nome (500 ms); a inclinação só com mouse | sobe 24 px em 500 ms; inclina até 4° com mola, 400 ms, `cubic-bezier(.34,1.56,.64,1)` | parado, já no lugar | cerca de 1 KB, ilha depois da abertura |
| 3 · A peça encaixa | a seção entra na tela (30% visível), uma vez | linha em 500 ms; peça de −4° a 0° em 300 ms, `cubic-bezier(.34,1.56,.64,1)` | a peça já aparece ligada, também sem JavaScript | cerca de 1 KB, ilha do sistema |
| 4 · O bot caminha | enquanto a área dele está na tela; para fora da tela ou com a pausa | 80 px/s, passada em dois tempos (`steps(2)`, 250 ms); para com 200 ms de saída suave | parado no lugar, ainda respondendo à escolha | na ilha do sistema, cerca de 2 KB a mais |
| 5 · O pagamento viaja | quem visita envia o pagamento fictício (clique, toque, Enter ou Espaço) | 600 ms por trecho, parada de 400 ms no IvyRisk, o selo carimba em 200 ms | os passos aparecem em texto, um a um | ilha da simulação, carregada quando a seção chega perto |

- Os efeitos 1 e 2 (sem a inclinação) são só CSS. O resto vive em ilhas pequenas, sem biblioteca de animação, carregadas depois da abertura: nada disso entra nos 100 KB do primeiro carregamento.
- Só `transform` e `opacity` animam. A rolagem é a do navegador.
- Nenhum texto, link ou botão espera uma animação. Com `prefers-reduced-motion`, com a pausa ou sem JavaScript, tudo aparece montado e parado.
- Os pesos são estimativa de desenho; a Builder mede.

## O que a Builder confere no código

Teclado e leitor de tela nos bots, os botões de alternância com `aria-pressed`, o contraste real no navegador, o peso medido das ilhas e o comportamento com `prefers-reduced-motion`. O que depende de leitor de tela fica como teste manual.
