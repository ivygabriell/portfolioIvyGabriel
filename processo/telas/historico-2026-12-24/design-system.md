# Design system: identidade "Bancada"

> **Histórico, sem efeito desde 2026-12-24.** A pessoa aprovou outra identidade nesse dia, e o registro que vale é o `processo/telas/README.md`. Os caminhos citados aqui são os desta pasta. O último código com a "Bancada" está na etiqueta `bancada-2026-12-24`.

O catálogo da identidade que a pessoa aprovou em 2026-12-19, na sessão da Lead. Com as capturas desta pasta e o `tokens.json`, ele é a fonte do desenho. O código segue este registro. Mudança de desenho começa no FigCraft e aqui, antes do código. Desde 2026-12-20 (issue #92), o desenho mora no FigCraft, no arquivo "Site Ivy Gabriel.figcraft", importado do Penpot com as mesmas páginas e pranchetas; os links do Penpot abaixo ficam como histórico da aprovação.

- **Original:** arquivo "New File 8" no Penpot, página "Identidade · v1" ([abrir](https://design.penpot.app/?screen=workspace&team-id=42288968-6e5e-808d-8008-f7ae72f29cd1&file-id=d8b5dc91-8a10-80c6-8009-1b37539607a2&page-id=e9ede83f-f783-80c0-8009-1eeaf8727662)). O link abre a página; cada prancheta se acha pelo nome, que é o mesmo das capturas (`README.md`).
- **A direção numa frase:** o portfólio é um sistema montado à mão em papel claro, com tinta quente e um único sinal laranja-avermelhado para o que liga e age. O nome gigante é a placa da máquina, e os bots são feitos das mesmas peças.
- **Telas:** página "D2 · Telas" do mesmo arquivo ([abrir](https://design.penpot.app/?screen=workspace&team-id=42288968-6e5e-808d-8008-f7ae72f29cd1&file-id=d8b5dc91-8a10-80c6-8009-1b37539607a2&page-id=c504dfaf-2ca6-8076-8009-1f328fdb6188)). As regras estão na seção "Telas", no fim deste catálogo.
- **Textos de exemplo:** as falas, rotas e eventos das pranchetas são de desenho. O conteúdo real vem da pessoa (T18).

## Decisões da aprovação (2026-12-19)

**Da pessoa:**
1. Identidade "Bancada" aprovada: cores, letras, nome gigante com avatar, bots, componentes e movimento.
2. Peças do sistema: fica a v2, com ícones próprios e pouco texto. A v1 fica no Penpot como histórico, marcada "substituída pela v2".
3. Os bots trabalham nas peças: carregam a peça até a porta, encaixam, a Revisão confere com a lupa e a linha liga.
4. Avatar: a pessoa mandou a foto. Ela está só no arquivo do desenho (FigCraft; antes, Penpot), na prancheta 03, e entra no repositório depois da verificação de dados pessoais (T04, issue #55). Até lá, as capturas mostram o marcador "avatar a definir". O recorte fino do contorno (remoção do fundo) fica para o conteúdo real (T18).

**Do Designer, dentro da identidade:**
- O link não tem variante desativada: o R-01 manda esconder o que falta, e não mostrar desativado. Os botões de som e de pausa saíram do site em 2026-12-20 (seção "Ajustes finais").
- A escala da prancheta 02 diz 88 px para o nome no celular, igual ao token `tamanho.nome.celular`.
- Os quadros da prancheta 05 mostram os bots em escala reduzida. No site, o tamanho segue a prancheta 04.

**Ajustes da revisão do PR #81 (code-reviewer):**
- O fluxo do pagamento ganhou o passo em que a API valida e o rolo de Logs ligado ao fluxo, com uma entrada por passo (R-37).
- No fluxo dos projetos, o `aria-hidden` cobre só o decorativo; peças e bots ficam fora dele. Na estação do rodapé (5A), os bots são enfeite e ficam dentro.
- O nome gigante tem regra fluida, e o topo em 360 × 640 tem limite de altura para a sessão das telas.
- Novas regras: o nome sobre a foto real, os fundos proibidos para linhas e portas, a vaga do estado de cada projeto e os olhos quando o bot trabalha.
- O botão desativado ganhou um rótulo neutro ("Ação"), e o primitivo `peso.medio`, que nada usava, saiu.

## Tokens

Os valores estão em `tokens.json`, a exportação DTCG dos tokens do Penpot: o conjunto `primitivos` (53 tokens; `raio.2` e `traco.modulo` entraram com as telas, em 2026-12-20), o conjunto `semantico/claro` (40; cinco entraram com as telas, em 2026-12-20), o tema `modo/claro` e o conjunto `movimento` (seção "Tokens de movimento"), que fica só neste arquivo porque o Penpot não tem tipo para duração e curva. As dimensões (espaço, tamanhos de letra, raio e traço) estão em px, sem unidade no arquivo, como o Penpot exporta. O código usa os semânticos; os primitivos só alimentam os semânticos. Não há tema escuro nesta versão (fica para depois da primeira publicação).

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
| `destaque.sinal-no-escuro` | sinal.300 | sinal sobre fundo escuro: contorno das pílulas da IA, sublinhado e rótulos do rodapé (2026-12-20) |
| `nivel.desenvolvimento` · `suporte` | sinal.500 · cobalto.500 | quadrado e círculo do nível na experiência e no rolo (2026-12-20) |
| `enfeite.ouro` · `chave` | mostarda.400 · verdete.600 | medalha e vagoneta; chaves do crachá. Só enfeite, nunca texto (2026-12-20) |

O "✓ liberado" do crachá usa `estado.ok` (ok.700), que já existia. Com esses cinco, nenhuma tela usa um primitivo direto. Os cinco entraram como variáveis no FigCraft na migração de 2026-12-20 (issue #92).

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

**O nome é fluido.** Os tokens `tamanho.nome.celular` (88) e `tamanho.nome.desktop` (232) são os tetos. No código, o nome segue a largura da tela, para nunca transbordar:

| Largura | Linhas | Regra | Exemplos |
|---|---|---|---|
| até 767 px | duas ("Ivy" e "Gabriel") | `clamp(72px, 29.5vw - 15px, 88px)` | 320 → 79,4 px · 349 em diante → 88 px |
| a partir de 768 px | uma | `clamp(112px, 20vw - 26px, 232px)` | 768 → 127,6 px · 1024 → 178,8 px · 1280 → 230 px · 1290 em diante → 232 px |

- **Por quê:** a 88 px, "Gabriel" mede cerca de 294 px e transborda em 320 px. Os 232 px de "Ivy Gabriel" medem cerca de 1.151 px e não cabem em 1024 px.
- **Conta:** as regras partem da largura medida no Penpot, com margens de 24 px no celular e 64 px no desktop. "Gabriel" mede cerca de 3,34 vezes o tamanho da letra, e "Ivy Gabriel" cerca de 4,96 vezes, em Bricolage 800 com espaçamento −3%.
  - **Celular (L de 320 a 767):** cabe quando 3,34 × letra ≤ L − 48, ou seja, letra ≤ 0,299 L − 14,4. A regra dá 0,295 L − 15, sempre abaixo: a folga é 0,0147 L + 2,1 px, positiva em toda a faixa. No teto de 88 px, "Gabriel" mede 293,9 px e precisa de L ≥ 342; o teto só começa em L = 349.
  - **Desktop (L de 768 a 1440):** cabe quando 4,96 × letra ≤ L − 128, ou seja, letra ≤ 0,2016 L − 25,8. A regra dá 0,20 L − 26, sempre abaixo: a folga é 0,008 L + 1 px. No teto de 232 px, "Ivy Gabriel" mede 1.150,7 px e precisa de L ≥ 1.279; o teto só começa em L = 1.290.
  - **Raiz em 16 ou 20 px:** os mínimos e a conta estão em px e vw, então o tamanho de letra do navegador não muda o nome. A regra antiga, em rem, transbordava com a raiz em 20 px (de 320 a 348 e de 768 a 821, pela conta do `test-engineer` no PR #89). O zoom do navegador continua aumentando o nome, porque escala px e vw juntos.
- **Nome acessível:** o nome acessível do h1 é exatamente "Ivy Gabriel". As letras que sobem ficam em `<span aria-hidden="true">`, e o nome inteiro vai num `<span>` escondido visualmente no mesmo h1. Os atrasos por letra vêm de classes ou de propriedades do CSS (por exemplo `.letra:nth-child(n)`), nunca de `style=` no HTML (`CONSTRAINTS.md`, "Nada em linha").
- **Âncora do topo:** o h1 tem `id="topo"` e `tabindex="-1"`. É o destino de "Voltar ao topo" (seção "Variações escolhidas", 5A).
- **Conferência:** a Builder confere no navegador, de 320 a 1440 px, com a raiz em 16 e em 20 px e depois de `document.fonts.ready`, que nenhuma linha transborda.

### Espaço, raio e traço

- **Espaço:** uma escala só, base 4 px: `espaco.1` a `espaco.10` = 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- **Raio:** `raio.0` (0, padrão: cantos retos), `raio.1` (4, peças e cartões), `raio.2` (16, pílula que quebra em duas linhas), `raio.pilula` (999, chips de projeto).
- **Traço:** `traco.fino` 1,5 (linha solta, borda leve), `traco.medio` 2 (contorno de peça), `traco.modulo` 2,5 (contorno das peças grandes), `traco.forte` 3 (linha ligada, anel de foco).
- **Por que os dois tokens novos (2026-12-20):**
  - `traco.modulo`: os módulos da bancada, o rolo de Logs, o crachá, o cartão perfurado e o para-choque são maiores que as peças e pedem um contorno mais forte que o `traco.medio`. O `traco.forte` fica reservado à linha ligada e ao foco, para o foco não se confundir com um contorno. São 144 usos nas telas.
  - `raio.2`: com `raio.pilula`, uma pílula de habilidade que quebra em duas linhas vira um oval. Com 16 px ela continua pílula nas pontas e não deforma.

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

**Limites:**
- sinal.500 como texto só a partir de 24 px (3,41).
- Mostarda.400 nunca é texto (1,76) e vai sempre com contorno de tinta.
- **Fundos proibidos:** linhas, portas e bordas que levam informação não vão sobre `superficie.recuo` (papel.200). Ali, sinal.500 dá 2,73 e tinta.400 dá 2,97, abaixo de 3:1. Sobre `superficie.peca` (papel.100) elas passam: 3,13 e 3,40.

## Componentes

**Alvo de toque:** botões e controles (botões, rádios, bots, "Detalhes", Menu, "Copiar e-mail") têm pelo menos 44 × 44 px. Links dentro de texto e links soltos seguem o critério 2.5.8 da WCAG: 24 × 24 px, ou um espaçamento que deixe um círculo de 24 px de diâmetro, centrado no alvo, sem tocar o círculo de outro alvo. **Como o teste mede:** em 360, 768 e 1280, o teste lê o `getBoundingClientRect()` de cada botão e controle e exige 44 × 44; para cada link, exige 24 × 24 ou, se for menor, confere que o círculo de 24 px dele não cruza o de nenhum outro alvo.

O foco é um anel de tinta de 3 px, afastado 3 px (sinal.300 no fundo escuro), só com teclado (`:focus-visible`), nunca removido e nunca coberto pelo cabeçalho.

| Componente | Variantes no Penpot | Elemento e padrão do APG | Regras |
|---|---|---|---|
| Botão principal | Estado: padrão, foco, pressionado, desativado | `<a>` quando leva a um lugar (currículo), `<button>` quando age; [Link](https://www.w3.org/WAI/ARIA/apg/patterns/link/) ou [Button](https://www.w3.org/WAI/ARIA/apg/patterns/button/) | 48 px de altura. Sinal.500 com sombra chapada de tinta; pressionado, a sombra some e o botão afunda 4 px. Uma ação principal por área. Desativado só para ação indisponível, por isso a prancheta usa o rótulo neutro "Ação"; o currículo que falta some (R-12). |
| Botão secundário | Estado: padrão, foco, pressionado, desativado | `<a>` ou `<button>`, como acima | Papel com contorno de tinta, sem sombra; pressionado, fundo papel.200. |
| Link | Estado: padrão, foco | `<a>`; [Link](https://www.w3.org/WAI/ARIA/apg/patterns/link/) | Sublinhado sinal.500 de 3 px (4 px no foco). Seta ↗ para sair do site. Abre na mesma aba, sem `target="_blank"`, e por isso não precisa de `rel="noopener"`; se um dia abrir em outra aba, leva `rel="noopener"` e o aviso "(abre em nova aba)" no nome. O link que falta some (R-01); não há estado desativado. |
| Etiqueta "simulação" | uma | texto, não interativo | Marca laranja e a palavra. Sempre à vista na simulação (R-37). |
| Etiqueta "planejada" | uma | texto, não interativo | Contorno tracejado e a palavra. Marca cada integração que ainda não existe no código (R-37). |

**Retirados em 2026-12-20:** o botão de som e o botão de pausar o movimento (R-38 e R-39). Continuam na prancheta "06 · Componentes" do Penpot só como histórico da identidade e não entram no código.

## Nome gigante com avatar (prancheta 03)

- O nome é o h1, em Bricolage 800: 232 px no desktop, numa linha; 88 px no celular, em duas ("Ivy" e "Gabriel").
- O avatar fica atrás das letras, sobre um círculo de sinal.500, e olha por cima delas. Ele nunca cobre o nome, a vaga, o currículo ou o contato.
- Linhas finas de tinta.400 saem do nome, com uma porta de sinal depois do "l".
- As capturas mostram o marcador "avatar a definir". A foto real está só no arquivo do desenho até a T04.
- **Nome sobre a foto real:** a foto tem fundo e roupa escuros, e as letras são tinta.900. Vale uma das duas regras, nesta ordem:
  1. A foto termina antes do topo das letras, como na prancheta 03 do Penpot: o busto é cortado por uma máscara logo acima delas. Atrás do nome só há papel ou sinal.500 (tinta.900 sobre sinal.500 dá 4,93).
  2. Se a foto passar atrás das letras, elas ganham contorno papel.50 de 2 px por fora. O contorno claro separa a letra do fundo escuro (papel.50 contra tinta.900 dá 16,80), bem acima dos 3:1 do texto grande. Onde o fundo da foto for mais claro, a Builder mede o contraste no navegador.
  
  O recorte fino do contorno da foto (cabelo e ombros) fica para o conteúdo real (T18).
- **Limite do topo:** em 360 × 640 e em 1280 × 720, o topo cabe inteiro sem rolar (R-01): nome, título, nível e modalidade, frase e os dois botões. O avatar nunca ganha espaço reduzindo o nome abaixo da regra fluida. Os tamanhos do avatar estão em "Ajustes finais", na seção "Telas".

## Bots (prancheta 04)

| Bot | Forma | Acessório | Cor |
|---|---|---|---|
| Lead | retângulo alto | bandeira | `bot.lead` |
| Designer | círculo | antena com losango | `bot.designer` |
| Builder | retângulo largo | plugue | `bot.builder` |
| Revisão | cúpula | lupa | `bot.revisao` |

- **Estados:** parado, andando, carregando uma peça e falando.
- **Tamanho:** 104 px de altura no desktop e 80 px no celular. A esclera tem sempre 16 px e a pupila 7 px. Exceção: na estação do rodapé (5A), os bots seguem as telas, com 124, 104 e 66 px (1280, 768 e 360), e os olhos acompanham a escala.
- **Balão:** até 120 caracteres.
  - Abre ao escolher o bot (clique, toque, Enter ou Espaço) e fecha com Esc, com um clique fora ou ao escolher o bot de novo.
  - O bot é um `<button aria-expanded>` ([Disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/)), e o balão fica numa região `role="status"`, sem `aria-live` junto (o `status` já é educado).
  - A fala é escrita antes e é verdadeira. O balão abre para o lado com espaço livre e nunca cobre texto, link ou botão.
- **Olhos:** só a pupila se move, numa camada própria, até 4 px do centro.
  - Com mouse, olha para o ponteiro; com toque, para o último ponto tocado; com teclado, para o elemento com foco.
  - Com menos movimento ou sem JavaScript, olha para a frente.
  - Enquanto trabalha numa peça, olha para ela, mesmo com o ponteiro em outro lugar. Quando termina, volta a seguir o ponteiro, o toque ou o foco.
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
  - **Gancho de teste:** a peça e a ligação levam `data-estado="solta|encaixando|ligada"`, que o teste lê sem depender do desenho. Com movimento reduzido ou sem JavaScript, o HTML já sai com `data-estado="ligada"`, sem passar pelos outros dois.
- **Selos de status:** ✓ 201 (`estado.ok`), ✕ 402 (`estado.erro`) e ! 500 (`estado.atencao`), sempre com cor, símbolo e número.
- **Linhas:** laranja é a rota do pagamento simulado; cinza tracejado é uma ligação de apoio. "Planejada" é palavra, não cor.
- **Fluxo do pagamento (R-37):**
  1. O pacote sai da tela e passa pelo cadeado.
  2. A API do IvyPay valida o pagamento (selo ✓ no IvyPay) e põe o evento na fila.
  3. O IvyRisk carimba ✓ 201 ou ✕ 402.
  4. Aprovado, o IvyBanking enche uma linha do banco, e a resposta 201 volta à tela.
  5. Em cada passo, o rolo de Logs, ligado ao fluxo por linhas de apoio, ganha uma entrada com o ícone da peça, o nível e o número do passo.
- **A Cache fica fora do fluxo, de propósito:** o pagamento fictício não lê nada guardado. Ela aparece só no catálogo de peças e no sistema da página.
- **Estado de cada projeto:** ao lado do nome de cada projeto (IvyPay, IvyRisk, IvyBanking) há uma vaga para o selo de estado (R-03), que o conteúdo preenche. A vaga existe mesmo quando a integração está "planejada".
- **Rótulos de tecnologia dos projetos:** o "Spring" no IvyRisk e no IvyBanking é de desenho. Os rótulos reais vêm do conteúdo (T18), confirmados pela pessoa.
- **Os bots montam:**
  1. O Builder carrega a peça até a porta.
  2. O Designer a encaixa.
  3. A Revisão confere com a lupa.
  4. Só então o Lead liga a linha.
- **Versão em texto:** o fluxo tem uma lista ordenada (`<ol>`) sempre no HTML. Quando ela aparece na tela depende da largura e do caso ("Visibilidade do fluxo", na seção "Telas"). Cada passo diz a peça por onde passa e, depois de uma simulação, o status em texto, com símbolo e palavra (nunca só cor):

  | Passo | Exemplo comum (201) | Exemplo suspeito (402) |
  |---|---|---|
  | 1. A tela em React envia POST /pagamentos. | ✓ enviado | ✓ enviado |
  | 2. A autenticação confere o token JWT. | ✓ token válido | ✓ token válido |
  | 3. A API do IvyPay valida o pagamento. | ✓ válido | ✓ válido |
  | 4. O evento entra na fila para o IvyRisk. (planejada) | ✓ na fila | ✓ na fila |
  | 5. O IvyRisk analisa o risco. (planejada) | ✓ aprovado | ✕ barrado |
  | 6. O IvyBanking grava o lançamento no banco. | ✓ gravado | — não acontece ("O IvyBanking não recebe nada.") |
  | 7. A tela recebe a resposta. | ✓ 201 criado | ✕ 402 recusado |

  Antes de enviar, a coluna de status fica vazia. Durante o envio, o passo atual diz "… em andamento" e os seguintes "— aguardando". As integrações "planejada" levam a palavra também no texto.
- **O que fica escondido do leitor de tela:** `aria-hidden` cobre só o decorativo: o pacote que viaja, as linhas e os selos animados.
  - As peças, com nome acessível, e os bots, que são `<button>`, ficam fora da região escondida.
  - Um elemento que recebe foco dentro de `aria-hidden` falha a WCAG 4.1.2 e a regra `aria-hidden-focus` do axe.
- **Celular e 768:** o diagrama toma a forma estreita, uma espinha de cartões de 60 px, um por passo, com o número, um rótulo curto e o status ao lado (seção "Telas"). O trilho fica à direita, como no desktop. Não há rolagem lateral.
- **Mapa das seções (R-36), decidido nas telas:** topo → Tela, projetos → API, habilidades → Contêiner e CI, experiência → Logs (a mesma peça vira a impressora do rolo), sobre mim → Autenticação (o cordão do crachá sai dela), contato → Requisição e resposta (201). Logs aparece duas vezes, de propósito: na experiência, como peça da seção, e dentro do fluxo dos projetos, como o rolo que registra cada passo.

## Movimento (prancheta 07)

| Efeito | Gatilho | Duração e curva | Sem movimento | JavaScript |
|---|---|---|---|---|
| 1 · O nome se monta | abertura da página, uma vez | `duracao.nome` ao todo, `duracao.nome-letra` entre letras, `curva.saida`; sobem 0,35 em, sem começar invisíveis | o nome aparece parado e inteiro | 0 KB, só CSS |
| 2 · O avatar espia | depois do nome (500 ms); a inclinação só com mouse | sobe 24 px em `duracao.avatar`; inclina até 4° em `duracao.avatar-inclina`, com `curva.mola` | parado, já no lugar | cerca de 1 KB, ilha depois da abertura |
| 3 · A peça encaixa | `limiar.secao` (30% da seção visível), uma vez | linha em `duracao.linha`; peça de −4° a 0° em `duracao.encaixe`, `curva.mola` | a peça já aparece ligada, também sem JavaScript | cerca de 1 KB, ilha do sistema |
| 4 · O bot caminha | quando a área dele entra (`limiar.presenca`); anda até a peça e para ao chegar, sem repetir | `velocidade.bot-px-por-s`, passada em dois tempos (`steps(2)`, `duracao.bot-passada`); para em `duracao.bot-parada`, `curva.suave` | parado no lugar, ainda respondendo à escolha | na ilha do sistema, cerca de 2 KB a mais |
| 5 · O pagamento viaja | quem visita envia o pagamento fictício (clique, toque, Enter ou Espaço) | `duracao.trecho` por trecho, `duracao.parada-risco` no IvyRisk, o selo carimba em `duracao.selo` | os passos aparecem em texto, um a cada `duracao.passo-texto` | ilha da simulação, carregada quando a seção está a `carga.margem-telas` (uma tela) de entrar |

- Os efeitos 1 e 2 (sem a inclinação) são só CSS. O resto vive em ilhas pequenas, sem biblioteca de animação, carregadas depois da abertura: nada disso entra nos 100 KB do primeiro carregamento.
- Só `transform` e `opacity` animam. A rolagem é a do navegador: nenhum código sequestra, trava ou muda a velocidade da rolagem. A rolagem suave do salto (`scroll-behavior: smooth`) só vale com `prefers-reduced-motion: no-preference`.
- Os nomes `duracao.*`, `curva.*`, `limiar.*`, `carga.*` e `velocidade.*` são do conjunto `movimento` de `tokens.json` (seção "Tokens de movimento").
- Nenhum texto, link ou botão espera uma animação. Com `prefers-reduced-motion` ou sem JavaScript, tudo aparece montado e parado. Não há botão de pausa (R-38).
- Os pesos são estimativa de desenho; a Builder mede.

## Telas (D2, issue #51)

**Aprovadas pela pessoa em 2026-12-20**, na sessão da Lead. As telas usam só os tokens e os componentes acima. Estão no arquivo do desenho, na página "D2 · Telas", nos tamanhos 360, 768 e 1280. O conteúdo é de exemplo e diz isso: projetos, experiência, certificações e textos reais vêm na T18, e os e-mails terminam em `.test`.

### Decisões da prévia (pessoa, 2026-12-19)

1. **Trilho à direita em todos os tamanhos.** A peça de cada seção se liga a ele por uma linha de sinal. O trilho termina na peça do contato.
2. **Projetos em linhas.** O destaque fica aberto. Os outros mostram o nome, o estado, uma linha com o problema, as tecnologias e o botão "Detalhes" ([Disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/)).
3. **Simulação:** dois rádios (Comum, R$ 120,00; Suspeito, R$ 9.800,00), o botão "Enviar pagamento fictício" e a caixa de resultado (`role="status"`). As telas mostram o 201 em 1280, o 402 em 768 e o estado antes do envio em 360, com os Logs vazios: "Cada passo vai ganhar uma linha aqui, com o nível escrito."
4. **O fluxo em 1280** é o diagrama com o rolo de Logs. **Em 768 e 360**, o diagrama toma a forma estreita, uma espinha de cartões, com o número, um rótulo curto e o status de cada passo. Onde fica a `<ol>` dos passos: "Visibilidade do fluxo".
5. **Bots:** a faixa "Quem constrói" fecha a seção de projetos. Desde 2026-12-20 ela é a linha de montagem (seção "Variações escolhidas").
6. **Links externos** abrem na mesma aba, com ↗.
7. **Nicho financeiro (R-01 e R-03).** O topo diz "Foco em sistemas financeiros: pagamentos, análise de risco e banco." ("Focused on financial systems: payments, risk analysis and banking."), com "sistemas financeiros" em sinal.700 e negrito (6,49:1). A frase cabe na dobra nos três tamanhos e nos dois idiomas. A abertura dos projetos diz "Três projetos que formam um sistema financeiro: pagamento, risco e banco". Os financeiros vêm primeiro (IvyBanking, IvyPay, IvyRisk) e o IvyAIDevelopment por último. Cada um diz, numa linha, que problema de finanças resolve. A história do suporte foi para "Sobre mim".
8. **Tecnologias de cada projeto:** só as usadas de fato. As que ela estuda aparecem com contorno tracejado e a etiqueta "planejada". O Kafka saiu.

### Pranchetas

| Prancheta no Penpot | O que mostra |
|---|---|
| Tela · 1280 / 768 / 360 · parte 1 · topo e projetos | topo, projetos, simulação, fluxo, Logs e bots |
| Tela · 1280 / 768 / 360 · parte 2 · habilidades a rodapé | habilidades, experiência, sobre mim e certificações, contato e rodapé |
| Dobra em inglês · 1280×720 e 360×640 | o topo em inglês, que cabe sem rolar |
| Menu aberto · 360 e 768 | o menu do celular e do tablet |
| 404 · 360 · pt, 404 · 1280 · pt e 404 · 1280 · en | a página não encontrada (R-30) |
| Imagem de prévia · 1200×630 · pt e en | a prévia do link (R-07) |
| Estados · 1280 | os estados dos R-01, R-02, R-03, R-05, R-06, R-12, R-19 e R-36 a R-39 |

### Componentes das telas

| Componente | Elemento e padrão do APG | Regras |
|---|---|---|
| Menu (até 1023 px) | `<button aria-expanded aria-controls>` com `<nav>`; [Disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) | Abre por baixo do cabeçalho, que fica fixo com o idioma. O botão vira "Fechar". Tem os links das seções que existem e o currículo. Esc fecha o menu e devolve o foco ao botão. Escolher um link fecha o menu e leva o foco à seção de destino (o h2 dela, com `tabindex="-1"`). O idioma fica no cabeçalho, que continua à vista; a lista do menu não o repete. A partir de 1024 px, os links ficam no cabeçalho. |
| Escolha do exemplo | `<fieldset>` com `<legend>` e dois `<input type="radio">`; [Radio Group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/) | Tab entra no grupo e as setas trocam a opção. A opção marcada tem borda de 3 px e o ponto cheio, não só a cor. |
| Botão de envio | `<button type="button">` | "Enviar pagamento fictício". Durante o envio, vira "Enviando…", em tinta.700 sobre papel.200 (9,30:1), com `aria-disabled="true"` (o foco fica nele), e os rádios ficam `disabled`. |
| Caixa de resultado | `<div role="status">` | Mostra o selo, a frase do resultado e, durante o envio, "Passo N de 7". É a região que anuncia (decisão R1). |
| Linha de projeto | `<article>` com `<h3>` | Nome, selo de estado, problema, tecnologias e links. Os detalhes ficam num [Disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) "Detalhes" (`<button aria-expanded>`), fechado por padrão. |
| Selo de estado do projeto | texto | "Em construção", "Concluído" ou "Arquivado": ícone e palavra em tinta.900 sobre papel.50 (16,80:1). O ícone completa o sentido, mas sozinho não basta. |
| Chip de tecnologia do projeto | `<li>` numa `<ul>` | Estático. Contorno contínuo quando usada. Tracejado quando estudada, seguido da etiqueta "planejada". |
| Item de habilidade | `<li>` numa `<ul>` | Texto parado, sem foco e sem ação: não destaca projetos (decisão da pessoa em 2026-12-20, que tirou "usei em projeto" e "estudando"). Pílula com contorno `borda.forte`, letra `tamanho.2` (15 px no desenho; ver "Valores fora da escala"), respiro `espaco.3` dos lados (14 px no desenho) e canto `raio.pilula`; texto que não cabe quebra em duas linhas, com canto `raio.2` (16 px). |
| Registro de experiência | `<article>` com `<h3>`, dentro de uma `<ol>` | Nível pela forma e pela palavra (quadrado `nivel.desenvolvimento` "desenvolvimento", círculo `nivel.suporte` "suporte"), cargo e de 1 a 3 frases. Período e vínculo são opcionais (R-05, PR #85): sem eles, a linha some e o resto sobe. "Serve para o código" é opcional só no texto provisório; com os dados reais, o registro de suporte mostra a linha (R-05). Fica no papel do rolo de Logs (seção "Variações escolhidas"). |
| Cartão da espinha (768 e 360) | parte do diagrama, `aria-hidden` | A forma estreita do diagrama, aprovada pela pessoa: a peça a 60 px, o número do passo num círculo de 26 px, um rótulo curto e o status. A `<ol>` completa dos passos fica no HTML, escondida visualmente com JavaScript ("Visibilidade do fluxo"). |
| Copiar e-mail | `<button>` com a mensagem em `role="status"` | O resultado aparece ao lado: "E-mail copiado." com ✓ (estado.ok, 6,07:1). Sem permissão, o e-mail fica selecionado e o texto diz "Não deu para copiar. Copie manualmente: o e-mail já está selecionado." Sem JavaScript, o botão não aparece, e o `mailto:` funciona. |
| Rodapé | `<footer>` | É o "Fim da linha" (seção "Variações escolhidas"). O mini-mapa do contato e a frase "Como foi feito" saíram por pedido da pessoa. Links com sublinhado `destaque.sinal-no-escuro`. |
| Módulo da bancada (2A) | `<section>` com `<h3>` e `<ul>` | Corpo papel.100, contorno de tinta `traco.modulo`, caixa de ícone de 56 px, h3 e a contagem em rótulo, no singular com um item ("1 item", "7 itens"). Os itens usam o componente "Item de habilidade". Ícone, portas e linhas: `aria-hidden`. Não recebe foco. |
| Rede da IA (2A) | o mesmo módulo, com corpo tinta.900 | Para a categoria de IA, marcada por um campo do conteúdo (o nome do campo fica para a T07). Uma regra só: não depende do tamanho da lista. Pílulas papel.50 sobre tinta.900, contorno `destaque.sinal-no-escuro`; a linha de sinal liga os itens na ordem de leitura do HTML. Em 360 vira uma espinha vertical, um item por linha. A linha é enfeite. |
| Rolo de Logs (3A) | `<ol>` de `<article>` com `<h3>`; impressora em `<div aria-hidden="true">` | A impressora tem o contador "N de T registros", a barra e o LED, que o JavaScript cria. O contador não é região viva: a lista inteira já está no HTML. O papel rasgado é desenho. A regra de impressão está em "3A". |
| Crachá (4B) | `<div>` com o texto e uma `<ul>` "Acessos liberados" | Faixa tinta.900 com o rótulo, texto curto e as soft skills. Cada item: chave desenhada (`enfeite.chave`, `aria-hidden`) e "✓ liberado" escrito em `estado.ok`. Em 360, só o "✓" à vista, com "liberado" em texto escondido visualmente. Não é controle: as chaves não se clicam. |
| Medalha (4B) | `<figure>` com `<figcaption>` | A medalha é desenho (`aria-hidden`); a `<figcaption>` tem o h3 do prêmio, a frase, a etiqueta do valor e o link do post. Some quando não há prêmio (R-19). Sem link, só o link some. Cor `enfeite.ouro`. |
| Cartão perfurado (4B) | `<ul>` de temas, num bloco com o h3 "Certificações" | Canto cortado, um furo por tema e a régua de números: enfeite. A `<ul>` segue a ordem do conteúdo, e o CSS a distribui em 5, 3 ou 2 colunas (1280, 768 e 360), de cima para baixo em cada coluna. Ao lado do h3, uma linha com o emissor e as horas ("Emissor · N horas de cursos"); sem horas, só o emissor. Some quando não há certificações. |
| Estação final (5A) | parte do `<footer>`, em `<div aria-hidden="true">` | Papel.100 com o para-choque (sinal.500 com listras de tinta e contorno `traco.modulo`), a curva do trilho e os quatro bots parados. Sem JavaScript, "Até logo!" aparece em texto ao lado do Lead. |
| Vagoneta (5A) | enfeite, `aria-hidden`, cor `enfeite.ouro` | Só anda quando quem visita escolhe "Voltar ao topo", que é um `<a href="#topo">` comum. O link leva a rolagem e o foco até o h1 (`id="topo"`, `tabindex="-1"`). Com movimento reduzido, não aparece andando: o salto é direto. |

### Variações escolhidas (pessoa, 2026-12-20)

A pessoa pediu duas variações mais ousadas para cinco pontos, na página "D2 · Variações", e escolheu uma de cada. As escolhidas estão nas telas completas, nas três larguras, no lugar das seções antigas. Cada uma tem ao lado uma prancheta "Notas · …", com a tira do movimento e as notas de movimento reduzido, sem JavaScript e acessibilidade. Nada fica escondido sem JavaScript.

O conteúdo real do sobre mim (o texto sobre a pessoa, as soft skills, o prêmio e os temas e o emissor dos cursos) está só no arquivo do desenho até a verificação de dados pessoais (T04, issue #55). As categorias e os itens de habilidades entram nas capturas como estão, porque são nomes de tecnologia e idiomas; a pessoa confere cada item antes de publicar (R-11). Este catálogo descreve os componentes, não o conteúdo.

| Ponto | Escolhida | Prancheta de notas |
|---|---|---|
| Quem constrói | 1A · Linha de montagem | "Notas · Quem constrói" |
| Habilidades | 2A · Bancada de módulos | "Notas · Habilidades" |
| Experiência | 3A · Rolo de Logs | "Notas · Experiência" |
| Sobre mim | 4B · Crachá | "Notas · Sobre mim" |
| Rodapé | 5A · Fim da linha | "Notas · Rodapé · Fim da linha" |

**1A · Linha de montagem (R-38).**
- Os quatro bots ficam numa esteira e montam uma peça em cadeia, num laço de 6 s: o Builder traz, o Designer encaixa (de −1,5° a 0°), a Revisão confere com a lupa e carimba ✓, e o Lead liga a linha. A peça pronta segue para o trilho.
- A linha que se desenha passa **por trás** dos bots: no Penpot e no código, ela vem antes deles na ordem de pintura.
- O balão é um contorno só, com a ponta ligada à caixa, e nunca cobre bot, texto nem botão. Em 1280 e 768 abre por cima da fila; em 360, embaixo da esteira, com a ponta no bot que fala.
- É a única área que se repete sozinha (a caminhada dos bots nas ligações termina ao chegar e para), e não tem botão de pausa (decisão da pessoa em 2026-12-20, R-38): os bots se movem sempre, em laço. O site deixa de cumprir o critério 2.2.2 da WCAG e registra a exceção.
- O título é o h3 "Quem constrói", com letra de rótulo. Nenhum texto fala de método ou processo.
- Cada bot é `<button aria-expanded>` ("Bot Builder" etc.), e a fala sai numa região `role="status"`. Esc fecha, e o foco fica no bot. Olhos: como na seção "Bots".
- Movimento reduzido no aparelho: a fila fica parada, com a peça já ligada, os olhos para a frente, e escolher um bot ainda abre a fala. O pulo de `duracao.pulo-bot` não acontece: o bot muda de estado sem se mover. Sem JavaScript: `<figure>` com os quatro bots parados e as quatro falas na `<figcaption>`.

**2A · Bancada de módulos (R-11 e R-36).**
- Cada categoria é um módulo: corpo `superficie.peca` com contorno `borda.forte` de `traco.modulo`, caixa de ícone de 56 px, h3 em Bricolage 700 `tamanho.3` (22 px no desenho), a contagem de itens em rótulo e os itens em pílulas. Os módulos se ligam por linhas de sinal com portas cheias, e a peça Contêiner e CI abre a seção.
- A categoria de IA ganha o módulo escuro e maior (`superficie.escura`), marcada por um campo do conteúdo (o nome fica para a T07): os itens ficam numa rede, ligados por uma linha de sinal na ordem de leitura, com pílulas papel.50 sobre tinta.900 (16,80) e contorno `destaque.sinal-no-escuro` (8,67). Em 360, a rede vira uma espinha vertical, um item por linha.
- **Grade:** em 1280, três colunas; os módulos largos ocupam duas, e os dois módulos curtos ficam empilhados ao lado do módulo escuro, com a mesma altura dele, sem vazio embaixo. Em 768, duas colunas, com o módulo escuro e o último módulo na largura toda. Em 360, uma coluna.
- **Título de duas linhas:** a contagem desce junto, a `espaco.1` da última linha (6 px no desenho). As pílulas ficam a `espaco.4` (16 px) da borda do módulo.
- Os itens são texto parado (componente "Item de habilidade"). Cada módulo é uma `<section>` com h3 e `<ul>`; ícones, portas e linhas são enfeite (`aria-hidden`).
- Movimento: uma vez, com `limiar.secao` (30% da seção visível), os módulos chegam soltos, encaixam um a um (`duracao.intervalo-modulo` entre eles; cada um em `duracao.encaixe`, `curva.mola`), a tampa abre e os itens caem para dentro; por último a rede acende nó por nó (`stroke-dashoffset`). Em 768 e 360, cada módulo encaixa quando ele mesmo passa de `limiar.secao`. Reduzido e sem JavaScript: tudo montado e aceso.

**3A · Rolo de Logs (R-05 e R-36).**
- A peça Logs vira a impressora: o **mesmo desenho** de rolo da peça Logs do fluxo dos projetos, sem moldura. O papel sai por um eixo ligado ao trilho e termina rasgado no picote. Na impressora ficam o contador "N de T registros", uma barra e um LED.
- **Contador e barra leem o mesmo número** (impressos ÷ total). Com tudo impresso, "2 de 2", barra cheia, LED apagado e o selo ✓ no fim do papel.
- **Ordem:** a do R-05, desenvolvimento primeiro e depois suporte, do mais recente ao mais antigo.
- **Texto provisório (R-05, PR #85):** as telas mostram dois registros sem período, vínculo, empresa nem resultado: o cargo e uma frase curta. O nível é sempre a primeira linha, então o que falta não deixa buraco.
- Movimento: a seção fica presa com `position: sticky` por até 1,5 tela, sem bloquear a rolagem; rolar de volta enrola o papel.
- **Quando cada registro sai:** com p o progresso da área presa (0 no começo, 1 no fim) e h₁ … hₙ as alturas dos registros na ordem do R-05, o registro k sai quando p passa de (h₁ + … + hₖ) ÷ (h₁ + … + hₙ), e volta a enrolar quando p fica abaixo disso. Com dois registros de mesma altura, o primeiro sai em 0,5 e o segundo em 1, como na prancheta de notas. O contador e a barra mostram quantos registros já saíram.
- **Mais trabalhos e textos longos:** o 1,5 tela se divide pela altura de cada registro, pela fórmula acima. Se o papel inteiro não cabe na tela, a seção não prende: só a impressora acompanha, e cada registro sai quando o topo dele passa de `limiar.registro` (70% da altura da tela, de cima para baixo). O cargo quebra em até duas linhas, a descrição vai até três frases, e o papel cresce para baixo, sem cortar nem ganhar rolagem própria.
- Acessibilidade: `<ol>` de `<article>` com h3. Impressora, eixo e picote são enfeite. O contador não é região viva. Reduzido e sem JavaScript: o papel aparece inteiro, sem contador nem barra.

**4B · Crachá (R-19 e R-36).**
- Sem foto. O crachá pende de um cordão de sinal que sai da peça Autenticação: faixa tinta.900 com o rótulo "Acesso · sobre mim", o texto curto sobre a pessoa e a lista "Acessos liberados".
- Cada soft skill é uma linha com uma chave desenhada (`enfeite.chave`) e "✓ liberado" escrito em `estado.ok` (5,58 sobre papel.100). Em 360, só o "✓", com o texto completo no HTML.
- **Medalha do prêmio:** a fita passa por uma argola presa ao mesmo cordão (em 360, a um segundo cordão que sai do trilho). Ao lado, h3, uma frase, a etiqueta do valor e o link para o post ↗. É um `<figure>` com o texto do prêmio.
- **Cursos:** um cartão perfurado com canto cortado, um furo por tema (enfeite) e os temas numa `<ul>` na ordem do conteúdo, que o CSS distribui em 5, 3 ou 2 colunas. O emissor e as horas ficam ao lado do h3 "Certificações".
- **Faltas (R-19):**
  - sem soft skills, a lista "Acessos liberados" e o fio acima dela somem, e o crachá fica com o texto;
  - sem texto, o crachá fica só com a faixa e a lista;
  - sem texto e sem soft skills, o crachá some, e a medalha pende direto do cordão da Autenticação;
  - prêmio sem link: só o link some;
  - sem prêmio, a medalha e o cordão dela somem; sem certificações, o cartão some.
- **Quadro parado** é o fim da animação: todos os acessos ligados e o cartão todo furado. O texto nunca fica inclinado parado: o crachá só balança na entrada (±6°, `duracao.balanco-cracha`, `curva.mola`) e termina reto.
- Com mouse, crachá e medalha inclinam até 3° para o ponteiro (enfeite). Reduzido e sem JavaScript: tudo parado e reto.

**5A · Fim da linha (rodapé).**
- O trilho da direita desce até o rodapé, faz a curva e termina num **para-choque**: bloco sinal.500 com listras de tinta, contorno `traco.modulo` e batente, sobre a estação de papel.100. Os quatro bots esperam na estação.
- O balão "Até logo!" abre do lado livre (à direita do Lead; em 360, em cima dele) e não cobre bot.
- Ficam nome e título, contato rápido (e-mail, LinkedIn e GitHub), PT e EN (`aria-current` no atual, `lang` em cada um) e "Voltar ao topo", `<a href="#topo">` com tinta.900 sobre sinal.500 (4,93). Saíram a frase das stacks e "Como foi feito".
- Movimento: na chegada (`limiar.secao`), a linha corre até o para-choque (`duracao.linha`) e o Lead acena (`duracao.aceno`); "Até logo!" fica por `duracao.balao-ate-logo`. Ao escolher "Voltar ao topo", o Builder pula na vagoneta, que sobe pelo trilho enquanto a página rola. Reduzido: salto direto, sem vagoneta. Sem JavaScript: a âncora funciona e a estação fica parada, com "Até logo!" em texto.
- **"Voltar ao topo":** `<a href="#topo">`, e `#topo` é o h1, com `tabindex="-1"`. O link leva a rolagem e o foco até o h1, com ou sem JavaScript. A rolagem suave só com `prefers-reduced-motion: no-preference`.
- A estação, a linha, a vagoneta e os bots do rodapé são enfeite (`aria-hidden`): o rodapé não tem bot clicável.

**Página como um todo.**
- O trilho é uma linha só, contínua, da peça Tela no topo até o para-choque do rodapé, nas três larguras. Cada seção se liga a ele por uma linha de sinal com porta.
- O contato perdeu o selo 201 solto, que repetia o da peça Requisição: fica "✓ Sistema completo" embaixo da peça.
- Mesma peça nos dois lugares: o Logs da experiência usa o desenho do rolo da peça Logs do fluxo; a Autenticação do sobre mim é a mesma peça do fluxo, com o cordão.

### Movimento das seções

| Seção | Gatilho | Duração | Movimento reduzido | Sem JavaScript |
|---|---|---|---|---|
| Quem constrói (1A) | sempre, enquanto a faixa passa de `limiar.presenca` | `duracao.laco-bots` (6 s); pulo de `duracao.pulo-bot` ao escolher um bot | bots parados, peça ligada, sem pulo; a fala ainda abre | `<figure>` com os bots parados e as quatro falas na `<figcaption>` |
| Habilidades (2A) | uma vez, com `limiar.secao` | `duracao.intervalo-modulo` entre módulos; `duracao.encaixe` com `curva.mola`; a rede acende nó por nó, `duracao.linha` por ligação | tudo montado e aceso | o mesmo HTML, montado |
| Experiência (3A) | a rolagem, presa por até 1,5 tela (fórmula em "3A") | acompanha a rolagem, nos dois sentidos | o papel inteiro, sem prender | o papel inteiro, sem contador nem barra |
| Sobre mim (4B) | uma vez, com `limiar.secao` | balanço ±6° em `duracao.balanco-cracha`, `curva.mola`; `duracao.intervalo-acesso` por acesso; `duracao.intervalo-furo` por furo | tudo parado e reto | igual ao reduzido |
| Rodapé (5A) | a chegada, uma vez, com `limiar.secao`; a vagoneta, ao escolher "Voltar ao topo" | linha em `duracao.linha`; aceno em `duracao.aceno`; "Até logo!" por `duracao.balao-ate-logo` | linha ligada, sem aceno, salto direto | âncora comum, estação parada |

- Só `transform` e `opacity` animam. `stroke-dashoffset` só para desenhar as linhas que ligam peças (habilidades e rodapé).
- Nenhum texto, link ou botão espera uma animação: tudo já está no HTML desde o início, e o movimento só mostra.
- Só "Quem constrói" se repete sozinho. A caminhada dos bots nas ligações (efeito 4) termina ao chegar e para. Não há botão de pausa (decisão da pessoa, R-38): o site deixa de cumprir o critério 2.2.2 da WCAG e registra a exceção. Quem ativa "reduzir movimento" no aparelho vê tudo parado.

### Tokens de movimento

Conjunto `movimento` de `tokens.json`, no formato DTCG (`duration`, `cubicBezier` e `number`). O catálogo usa estes nomes no lugar de "suave", "mola", "perto" e "na tela".

| Token | Valor | Uso |
|---|---|---|
| `curva.saida` | `cubic-bezier(.16,1,.3,1)` | o nome se monta |
| `curva.mola` | `cubic-bezier(.34,1.56,.64,1)` | encaixe da peça e do módulo, inclinação do avatar, balanço do crachá |
| `curva.suave` | `cubic-bezier(0,0,.58,1)` | parada do bot |
| `duracao.nome` · `nome-letra` | 700 ms · 35 ms | o nome se monta |
| `duracao.avatar` · `avatar-inclina` | 500 ms · 400 ms | o avatar espia |
| `duracao.linha` · `encaixe` | 500 ms · 300 ms | a linha se desenha · a peça ou o módulo encaixa |
| `duracao.bot-passada` · `bot-parada` | 250 ms · 200 ms | o bot caminha e para |
| `duracao.trecho` · `parada-risco` · `selo` | 600 ms · 400 ms · 200 ms | o pagamento viaja |
| `duracao.passo-texto` | 1.200 ms | um passo em texto com movimento reduzido |
| `duracao.laco-bots` · `pulo-bot` | 6.000 ms · 150 ms | "Quem constrói" |
| `duracao.intervalo-modulo` | 120 ms | entre módulos da bancada |
| `duracao.balanco-cracha` · `intervalo-acesso` · `intervalo-furo` | 900 ms · 150 ms · 40 ms | sobre mim |
| `duracao.aceno` · `balao-ate-logo` | 600 ms · 2.000 ms | rodapé |
| `limiar.secao` | 0,3 | a seção conta como "entrou" com 30% visível (`threshold` do `IntersectionObserver`) |
| `limiar.presenca` | 0 | a área conta como "na tela" com qualquer parte visível |
| `limiar.registro` | 0,7 | um registro do rolo sai quando o topo dele passa de 70% da altura da tela |
| `carga.margem-telas` | 1 | uma ilha carrega quando a seção está a uma altura de tela de entrar (`rootMargin` de 100% embaixo) |
| `velocidade.bot-px-por-s` | 80 | a caminhada do bot |

- O Penpot não tem tipo para duração e curva, então este conjunto fica só no arquivo, fora do `$metadata` dos conjuntos do Penpot.
- O tempo do aceno (600 ms) é decisão do Designer no registro: a prancheta de notas mostra o aceno sem dizer a duração.

### Visibilidade do fluxo (R-37)

A `<ol>` dos sete passos está sempre no HTML. A tabela diz o que aparece na tela.

| Caso | 1280 | 768 e 360 |
|---|---|---|
| Com JavaScript | o diagrama e o rolo de Logs; a `<ol>` fica escondida visualmente (continua para o leitor de tela) | a espinha, forma estreita do diagrama aprovada pela pessoa, com rótulos curtos e o status; a `<ol>` completa fica escondida visualmente |
| Movimento reduzido | o diagrama parado, já ligado, e a `<ol>` à vista embaixo dele, recebendo o status de cada passo a cada `duracao.passo-texto` (painel "R-37 · Simulação com movimento reduzido") | a espinha parada recebe o status de cada passo no mesmo ritmo; a `<ol>` continua escondida visualmente |
| Sem JavaScript | o diagrama parado, a `<ol>` à vista e a linha do exemplo suspeito; sem rádios, botão nem caixa | a espinha parada (`aria-hidden`), a `<ol>` à vista embaixo dela e a linha do exemplo suspeito |

- Em todos os casos, o leitor de tela recebe a `<ol>` completa e a caixa de resultado (`role="status"`), e nunca a espinha.
- "Escondida visualmente" é a classe que tira da tela e mantém na árvore de acessibilidade, nunca `display: none` nem `aria-hidden`.

### Contraste dos pares novos

WCAG 2.2, pela fórmula de luminância relativa, com os primitivos de `tokens.json`.

| Par | Onde | Contraste | Nível |
|---|---|---|---|
| tinta.900 · papel.50 | pílula de habilidade, rolo de Logs, cartão perfurado, balão "Até logo!" | 16,80 | AAA |
| tinta.900 · papel.100 | módulo (h3), crachá (texto) | 15,42 | AAA |
| tinta.500 · papel.100 | contagem do módulo, "Acessos liberados" | 5,76 | AA |
| papel.50 · tinta.900 | rede da IA, faixa do crachá, texto do rodapé | 16,80 | AAA |
| `destaque.sinal-no-escuro` (sinal.300) · tinta.900 | contorno das pílulas da IA, sublinhado e rótulos do rodapé, foco no escuro | 8,67 | AAA / ≥ 3:1 |
| `estado.ok` (ok.700) · papel.100 | "✓ liberado" no crachá | 5,58 | AA |
| tinta.900 · `enfeite.ouro` (mostarda.400) | "Xº lugar" na medalha (texto do desenho; o texto do site está na `<figcaption>`) | 9,55 | AAA |
| tinta.900 · sinal.100 | etiqueta do valor do prêmio | 14,61 | AAA |
| tinta.900 · sinal.500 | "Voltar ao topo" | 4,93 | AA |
| tinta.700 · papel.200 | botão "Enviando…" (`aria-disabled`) | 9,30 | AAA |
| não texto: sinal.500 · papel.50 | quadrado do nível "desenvolvimento", barra do rolo, linhas | 3,41 | ≥ 3:1 |
| não texto: `nivel.suporte` (cobalto.500) · papel.50 | círculo do nível "suporte" | 6,24 | ≥ 3:1 |
| não texto: sinal.500 · papel.100 | para-choque sobre a estação | 3,13 | ≥ 3:1 |
| não texto: sinal.500 · tinta.900 | linha da rede da IA, "Voltar ao topo" no rodapé escuro | 4,93 | ≥ 3:1 |

- As chaves (`enfeite.chave`), a vagoneta (`enfeite.ouro`) e a régua de números do cartão (tinta.400) são enfeite e não levam informação.
- Os níveis do rolo e da experiência dizem a palavra ("desenvolvimento", "suporte"), além da forma e da cor.

### Valores fora da escala

As pranchetas aprovadas têm alguns tamanhos de letra fora da escala de `tamanho.1` a `tamanho.7`. Para não abrir tokens de letra para diferenças de 1 a 3 px, a Builder usa o passo mais próximo da escala; no empate, o menor. A hierarquia continua a mesma. Como o texto muda até 3 px, a Builder confere no navegador, em 360, 768 e 1280, que nenhum texto ganha linha a mais nem vaza da caixa; se ganhar, avisa a Lead antes de mudar o desenho.

| No desenho | Onde | No código |
|---|---|---|
| 14 | rótulo do bot no balão | `tamanho.1` (13) |
| 15 | pílulas de habilidade e de tecnologia | `tamanho.2` (16) |
| 18 | texto do crachá | `tamanho.2` (16), pela regra do empate |
| 22 | h3 dos módulos | `tamanho.3` (20) |
| 27 e 28 | "lugar" e h3 do prêmio | `tamanho.4` (25) |

- Os textos de 8 a 12 px e o "Xº" de 55 px fazem parte dos desenhos (rótulos dentro das peças, selos, régua do cartão e medalha): eles escalam com o desenho, dentro do SVG, e não são texto do site. A informação deles está em texto de verdade ao lado.
- **Espaços:** a mesma regra vale para espaços fora de `espaco.1` a `espaco.10`. Exemplos: o respiro de 14 px da pílula vira `espaco.3` (12), e os 6 px entre o título de duas linhas e a contagem do módulo viram `espaco.1` (4).
- Os cantos de 2, 3, 6 e 12 px também ficam dentro dos desenhos (furos, visor, batente, crachá). O resto usa `raio.0`, `raio.1`, `raio.2` e `raio.pilula`.
- **Traço de 2,5 px:** o teste não mede a espessura exata de `border-width` (o navegador arredonda frações de px conforme a densidade da tela). Ele confere que o CSS usa `traco.modulo` e que o contorno aparece.

### Ajustes finais (pessoa, 2026-12-20)

Pedidos da pessoa ao revisar as telas completas. Com eles, ela considera as telas prontas.

1. **Avatar maior no topo**, nas três larguras e nas duas dobras em inglês. Continua o marcador "avatar a definir"; a foto real fica só no arquivo do desenho até a T04.

   | Largura | Círculo (antes → agora) | Onde fica | O topo desce |
   |---|---|---|---|
   | 1280 | 300 → 375 px | atrás de "Ga", com o topo a 67 px | 40 px |
   | 768 | 230 → 290 px | atrás de "Ga", com o topo a 71 px | 40 px |
   | 360 | 150 → 190 px | à direita de "Ivy", com o topo a 64 px | 40 px |

   - **Nome sobre a foto:** vale a regra 1 de "Nome gigante com avatar". Em 1280 e 768, os ombros terminam na linha de cima da caixa do nome, antes do topo das letras; atrás das letras só há o círculo de sinal.500 (4,93:1). Em 360, o avatar fica ao lado de "Ivy" (que vai até 146 px) e termina antes de "Gabriel".
   - **Sem rolar (R-01):** em 1280 × 720, a frase do nicho termina em 700 px e os botões em 654 px; em 360 × 640, os botões terminam em 542 px e os links em 598 px. As dobras em inglês têm as mesmas medidas.
   - A ligação tracejada do avatar à peça Tela começa na borda do círculo novo.
2. **Sem botão de pausa (R-38).** Saiu do cabeçalho e de "Quem constrói", nas três larguras. Os bots se movem sempre, em laço. Com "reduzir movimento" no aparelho, ficam parados, com a peça ligada, e ainda abrem a fala. A exceção ao critério 2.2.2 da WCAG está registrada no R-38.
3. **Sem botão de som (R-39).** Saiu do cabeçalho. Os sons tocam só depois da primeira interação de quem visita (clique, toque ou tecla), são efeitos curtos, no mesmo volume baixo, limitado no código.
   - **Limites do som (o código pode ficar abaixo):** ganho máximo de 0,2 num único `GainNode` de saída, por onde passa todo som; ataque e soltura de pelo menos 10 ms, para não estalar; nenhuma fundamental acima de 4 kHz; cada efeito dura até 1 s; o volume é o mesmo entre os efeitos. Sem áudio ou sem JavaScript, o site fica em silêncio. O som nunca é a única forma de saber que algo aconteceu.
4. **Cabeçalho:** só os links das seções (ou o botão Menu, até 1023 px) e o idioma, que vai para a margem direita.
5. **Tema claro e escuro:** pedido e depois descartado pela pessoa no mesmo dia. Não há botão de tema, telas escuras nem tokens escuros. O site tem só o tema claro.

As notas de "Quem constrói" e os painéis "R-37 · Simulação com movimento reduzido" e "R-38 e R-39 · Movimento e som", na prancheta "Estados · 1280", já dizem isso.

### Pendências do catálogo (comentário da Lead na issue #51)

**Situação em 2026-12-20:** as cinco obrigatórias (R1 a R5) estão fechadas pelo desenho, como abaixo. Das opcionais e dos ajustes menores, nenhum fica aberto no desenho. A regra do nome foi refeita para a raiz em 16 e em 20 px ("O nome é fluido"), e a Builder confere no navegador.

**R1 · Controle da simulação (R-37).**
- **Elementos e teclado:** como na tabela acima. Tab chega ao grupo de rádios, as setas escolhem, e Tab segue para o botão, que Enter ou Espaço acionam.
- **Segundo acionamento durante a animação:** o botão fica `aria-disabled="true"` com "Enviando…", e o clique não faz nada. Ele não usa `disabled`, para o foco não se perder. Os rádios ficam `disabled` até o fim.
- **Movimento reduzido:** não há pausa (R-38). Com "reduzir movimento" no aparelho, a animação não roda: os passos entram em texto, um a cada 1,2 s, no fim da lista, e o resultado chega igual (painel "R-37 · Simulação com movimento reduzido").
- **Sem JavaScript:** os rádios, o botão e a caixa não existem. Ficam o diagrama parado (com as peças "planejada" tracejadas), a `<ol>` dos sete passos à vista ("Visibilidade do fluxo") e a linha "No exemplo suspeito, o IvyRisk barra o pagamento, o IvyBanking não recebe nada e a tela recebe 402 recusado."
- **402:** a caixa mostra o selo ✕ 402, o título "Barrado · 402" e a frase "O IvyRisk recusou o pagamento suspeito. Nada foi gravado." O passo 6 fica "— não acontece".
- **Região que anuncia:** a caixa de resultado, `role="status"`, sem `aria-live` junto. Ela anuncia "Passo N de 7" e o status de cada passo, e no fim o resultado. Os selos animados continuam `aria-hidden`, porque o texto da caixa diz o mesmo.

**R2 · Status de cada passo:** definido na tabela da "Versão em texto", com símbolo e palavra para o 201 e o 402. A frase "cada passo diz a peça e o status" agora vale.

**R3 · Bots sem JavaScript (R-38).**
- Sem JavaScript, os bots aparecem parados, como `<figure>`, com a fala na `<figcaption>` ("Builder: Essa é pesada!"). Não há balão.
- Não há botão de pausa nem de som em nenhum caso (2026-12-20).
- Com JavaScript, cada bot é `<button aria-expanded>` com o nome "Bot Lead", "Bot Designer", "Bot Builder" e "Bot Revisão".
- Esc fecha o balão, e o foco fica no bot que o abriu. Um clique fora fecha o balão sem mover o foco.

**R4 · Peças.** Cada peça é um `<svg role="img" aria-labelledby>` com `<title>`, que traz o nome acessível da tabela das peças. Nunca `aria-label` numa `<div>` genérica. A peça não recebe foco: não tem ação, e o texto da seção diz o mesmo.

**R5 · O fluxo em 360.** A espinha mostra os nomes dos projetos (IvyPay, IvyRisk, IvyBanking) em chips escuros, o selo de estado, "planejada" nos passos 4 e 5 e o rolo de Logs embaixo, vazio antes do envio. Prancheta "Tela · 360 · parte 1".

**Opcionais:**
- **Retomar com movimento reduzido:** deixou de existir com a pausa (2026-12-20). Com movimento reduzido, tudo fica parado.
- **Ritmo dos passos em texto sem movimento:** 1,2 s por passo, cerca de 8 s ao todo. Cada passo é anunciado.
- **`stroke-dashoffset`:** permitido só para desenhar as linhas que ligam as peças, além de `transform` e `opacity`. Com movimento reduzido, a linha já aparece inteira.
- **Nível do log pela forma e pelo texto:** o rolo escreve o nível ("✓ 3 · ok", "✕ 5 · erro", "— 6"), e a experiência usa forma e palavra.
- **`clamp` do nome com letra de 20 px no navegador:** resolvido na regra (px e vw, com a conta escrita em "O nome é fluido"). A Builder confere de 320 a 1440 px, com a raiz em 16 e em 20 px, depois de `document.fonts.ready`.
- **Limite do topo em 1280×720 e nos dois idiomas:** conferido nas pranchetas de dobra. Em 360×640, o topo cabe sem rolar em português e em inglês.
- **Som sem JavaScript e sem áudio:** não há botão. O JavaScript só toca se `AudioContext` existir e puder ser criado depois da primeira interação; se falhar, o site fica em silêncio.
- **Chip de tecnologia (R-36):** na tabela acima, nos projetos e nas habilidades.

**Ajustes menores:**
- **Texto sobre `bot.lead`:** usa tinta.900, nunca papel.
- **Selo de estado:** pelo menos 4,5:1. Os selos de status usam papel.50 sobre estado.ok (6,07) ou estado.erro (7,27), e o selo de estado do projeto usa tinta.900 sobre papel.50 (16,80).
- **`rel="noopener"`:** só com `target="_blank"`, e com o aviso de nova aba. Os links do site abrem na mesma aba (componente Link).

### Estados (prancheta "Estados · 1280")

- **Movimento e som (R-38 e R-39):** sem botão de pausa nem de som. Com movimento reduzido, os bots ficam parados; o som toca só depois da primeira interação, dentro dos limites de "Ajustes finais" (painel "R-38 e R-39 · Movimento e som").
- **Seção vazia (R-36):** a seção, o item do menu e a peça somem, e as peças vizinhas se ligam direto.
- **Atalho ausente (R-01 e R-12):** sem o PDF num idioma, o botão do currículo some e Contato vira o botão principal. Sem LinkedIn ou GitHub, só aquele link some.
- **Projeto (R-03):** sem demonstração, "Sem demonstração online" entra no lugar do botão; sem repositório, só o botão do código some.
- **Sobre mim (R-19):** a parte não tem foto desde 2026-12-20 (o crachá). As faltas (sem soft skills, sem texto, sem prêmio, prêmio sem link, sem certificações) estão em "4B". Os temas ficam todos à vista, em colunas, sem botão de abrir.
- **Experiência (R-05):** sem período ou sem vínculo, só aquela linha some, e o registro não deixa buraco. Sem data de fim, "atual" ("present").
- **Raiz sem JavaScript (R-02):** os botões "Português" e "English", cada um com o seu `lang`.
- **404 (R-30):** a peça Tela desligada, com o selo ✕ 404 e o cabo solto (decorativos), o h1 "Esta página não existe." e o link para o início daquele idioma. Funciona sem JavaScript.
- **Imagem de prévia (R-07):** 1200×630, nome, título, a linha do nicho, o domínio e duas peças ligadas. Uma por idioma.

## O que a Builder confere no código

O nome sem transbordar com a raiz em 16 e em 20 px, os alvos de toque como em "Componentes", o foco depois de "Voltar ao topo" e dos links do menu, os limites do som, a visibilidade do fluxo nos três casos, o `data-estado` das peças, teclado e leitor de tela nos bots, que nenhum som toca antes da primeira interação e que o volume fica no limite do código, o contraste real no navegador, o peso medido das ilhas e o comportamento com `prefers-reduced-motion`. O que depende de leitor de tela fica como teste manual.
