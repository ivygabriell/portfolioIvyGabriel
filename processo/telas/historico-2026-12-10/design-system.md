# Design system: Site Ivy Gabriel

> **Histórico, sem efeito desde 2026-12-15.** Catálogo da versão de venda de serviços. A identidade aprovada em 2026-12-19 está em `processo/telas/design-system.md`. Não construa a partir deste arquivo.

Este catálogo registra as telas que a pessoa aprovou em 2026-12-10, na sessão da Lead. Junto com as capturas desta pasta e o `tokens.json`, ele é a fonte do desenho. O código segue este registro à risca. Mudanças de tela começam no Penpot e neste registro, antes do código (ver "Fugir do comum" e "Mobile-first" em `processo/requisitos.md`).

- **Original:** arquivo "Site Ivy Gabriel" no Penpot ([abrir a página Telas](https://design.penpot.app/#/workspace?team-id=42288968-6e5e-808d-8008-f7ae72f29cd1&file-id=b91b2e38-9f03-8106-8009-1371b304aa6d&page-id=aecda2d5-8a1d-80cd-8009-13df6ba08964)).
- **Páginas do arquivo:**
  - "Direções": histórico;
  - "Identidade": tokens, componentes e fichas de movimento;
  - "Telas": as pranchetas aprovadas.
- **Tokens:** `tokens.json`, no formato DTCG que o Penpot importa. Tem dois conjuntos, `primitivos` (80 tokens) e `semanticos` (47), e o tema `site / padrão`.
- **Textos:** todos marcados `[exemplo]` são provisórios. O conteúdo real vem da pessoa (pendência na memória do projeto). O e-mail aparece como `contato@[exemplo].com`. O número de WhatsApp nunca aparece no desenho.

## Decisões da aprovação (2026-12-10)

**Da pessoa:**
1. **Mídia:** vídeo no topo; imagem nos projetos e no "sobre mim". As pranchetas da opção descartada foram apagadas do Penpot: topo com imagem, projetos com vídeo e "sobre mim" com vídeo.
2. **Tablet (768):** usa a composição do celular, com display de 56 px e a mídia entre as linhas do título. A prancheta "Início · 768 · 01 topo · vídeo" foi refeita assim.
3. **Prévia que segue o cursor nos serviços (desktop):**
   - fica;
   - só com mouse (`hover: hover` e `pointer: fine`);
   - é decorativa (`aria-hidden`), sem informação que não esteja na linha;
   - desligada com `prefers-reduced-motion`.

**Ajustes aprovados pela Lead dentro da identidade:**
- O token `tipo.display-extremo` (40 px no celular, 112 no desktop, entrelinha 0,95) e o primitivo `tamanho.112`.
- No celular, quando o botão do topo sai da tela, um botão "pedir orçamento →" fica fixo como pílula no canto inferior direito (ver `R-14-servicos-celular.png`). Ele abre a mesma conversa. Regra para o código: o botão não pode cobrir um controle que precise de toque.
- O cartão de serviço virou uma linha de índice, separada por fios, em vez de um cartão com caixa. A linha tem o número, o ícone de traço, o título, uma linha de texto, "para: …" e o próprio botão "pedir orçamento →".

**Ajustes do Designer no registro:** ajustes de acabamento feitos ao exportar, sem mudar a composição.
- Rodapé do celular: o nome gigante subiu 12 px para continuar legível depois do corte.
- Conversa, erro no desktop: o balão do assistente passou a quebrar a linha dentro do painel.
- Conversa, fechamento no celular: o painel desce, para mostrar o botão que recebe o foco de volta.
- Aviso de privacidade em inglês, desktop: o menu foi traduzido, com "en" marcado como atual.

## Tokens

Os valores estão em `tokens.json`. O código usa os semânticos; os primitivos só alimentam os semânticos.

### Cor

Há dois contextos, `escuro` e `claro`, que alternam entre as seções:
- escuro: topo, para quem eu trabalho, como eu trabalho, vamos conversar e rodapé;
- claro: serviços, projetos, sobre mim, aviso de privacidade e o painel da conversa.

| Token semântico | Uso | Contraste |
|---|---|---|
| `escuro.texto.principal` | texto sobre o escuro | 16,33:1 na base, 13,08:1 na elevada |
| `escuro.texto.apoio` | linha de apoio | 7,73:1 e 6,19:1 |
| `escuro.texto.destaque` (turquesa 400) | "mais tempo.", números e rótulos | 10,95:1. **Nunca sobre giz ou branco** (1,49:1) |
| `escuro.acao.fundo` / `.texto` | botão principal no escuro | 10,95:1 (hover 12,60:1) |
| `escuro.borda.controle` | contorno de chip e botão secundário | 7,73:1 |
| `escuro.erro` | erro, sempre com ícone e texto | 8,09:1 |
| `claro.texto.principal` | texto sobre o claro | 16,33:1 na base, 18,47:1 na elevada |
| `claro.texto.apoio` | linha de apoio | 5,75:1 e 6,51:1 |
| `claro.texto.link` (turquesa 700) | link, sempre sublinhado | 5,32:1 e 6,01:1 |
| `claro.acao.fundo` / `.texto` | botão principal no claro | 6,01:1 (hover 8,16:1) |
| `claro.borda.controle` | chip, campo e botão secundário | 5,75:1 |
| `claro.erro` | erro, sempre com ícone e texto | 5,78:1 |
| `conversa.assistente.*` | balão do assistente (branco) | 18,47:1 |
| `conversa.cliente.*` | balão do cliente (turquesa 700) | 6,01:1 |
| `*.borda.sutil` | fios decorativos | não identificam controle |
| `*.foco` | anel de foco de 2 px | turquesa 400 no escuro, noite 900 no claro |

Não há degradê nem roxo. A cor-assinatura (turquesa 400) aparece só no escuro.

### Tipografia

- Títulos em **Unbounded** 700 (`fonte.titulo`, só títulos curtos).
- Texto em **Instrument Sans** (`fonte.texto`).
- As duas fontes são SIL OFL 1.1, servidas pelo próprio site.

| Token | Celular | Desktop | Uso |
|---|---|---|---|
| `tipo.display-extremo` | 40 / 0,95 | 112 / 0,95 (80 em 1024) | título do topo, palavras do "como eu trabalho", "vamos conversar", "Projetos", "Privacidade" e o nome do rodapé |
| `tipo.display` | 36 / 1,1 | 80 / 1,1 (56 de 768 a 1023) | frase do "sobre mim" |
| `tipo.titulo-secao` | 28 / 1,2 | 48 / 1,2 | h2 |
| `tipo.titulo-cartao` | 20 / 1,3 | 24 / 1,3 | h3 de serviço e de projeto |
| `tipo.corpo-grande` | 18 / 1,5 | 20 / 1,5 | linha de apoio do topo |
| `tipo.corpo` | 16 / 1,5 | 16 / 1,5 | texto e balões da conversa |
| `tipo.rotulo` | 14 / 1,3 | 14 / 1,3 | etiqueta, chip e rótulo, em minúsculas |
| `tipo.botao` | 16 / 1,3 | 18 / 1,3 | botões |
| `tipo.marca` | 20 / 1,3 | 20 / 1,3 | "ivy gabriel" no menu |

No tablet (768), o título do topo usa 56 px.

### Espaço, raio, borda e sombra

- **Espaço:** `espaco.1` a `espaco.10` = 4, 8, 12, 16, 24, 32, 48, 64, 96 e 128. Margem lateral de 20 no celular, 40 no tablet e 64 do 1024 em diante.
- **Raio:**
  - `pequeno` 4 (etiqueta);
  - `medio` 8 (mídia e cartão de projeto);
  - `grande` 16 (painel da conversa e balões);
  - `pilula` 999 (botões e chips).
- **Borda:** `fina` 1 (fios e contornos); `foco` 2 (anel).
- **Sombra:** só `sombra.painel`, no painel da conversa e no menu do celular.

### Movimento

O Penpot não mostra o movimento. As fichas da página "Identidade" e os tokens guardam os tempos.

| Token | Valor | Onde |
|---|---|---|
| `duracao.rapida` | 150 ms | hover de botão, link e chip |
| `duracao.media` | 250 ms | abrir menu e troca de imagem |
| `duracao.lenta` | 400 ms | seção entrando ao rolar |
| `duracao.entrada` + `duracao.escalonamento` | 700 ms + 60 ms por palavra | título do topo entrando palavra por palavra |
| `duracao.video-fade` | 400 ms | capa → vídeo |
| `duracao.faixa` | 40 s, curva `linear` | uma volta da faixa do R-17 |
| `duracao.passo` | 1200 ms | linha do "como eu trabalho" se desenhando, por passo |
| `duracao.digitando` / `-ciclo` | 600 / 1200 ms | "digitando" da conversa (0 nos testes) |
| `video.loop-max` | 8 s | loop do vídeo, sem som |
| `duracao.reduzida` | 0 | tudo, com `prefers-reduced-motion` |

**Curvas:** o Penpot não tem tipo para curva, então cada uma virou quatro números (`curva.<nome>.x1`, `y1`, `x2` e `y2`).
- `saida-expo`, `cubic-bezier(0.19, 1, 0.22, 1)`: entradas e realces.
- `padrao`, `cubic-bezier(0, 0, 0.2, 1)`: hover e troca de estado.
- `linear`: faixa.

**Com `prefers-reduced-motion`:**
- o vídeo fica parado na imagem de capa;
- a faixa fica parada;
- a linha do "como eu trabalho" aparece inteira;
- as seções aparecem sem deslocamento;
- a prévia que segue o cursor some;
- o "digitando" vira um texto estático.

## Componentes

Os componentes estão na biblioteca local do arquivo. As variantes estão na página "Identidade". O padrão de acessibilidade é o que o código deve seguir.

| Componente | Variantes | Padrão a seguir |
|---|---|---|
| Botão · escuro / Botão · claro | Tipo: principal, secundário · Estado: padrão, hover, foco, ativo, desativado | `<button>` nativo, ou `<a>` quando navega. Alvo mínimo de 44 × 44 |
| Link · escuro / Link · claro | padrão, hover, foco, ativo, desativado | `<a>` sempre sublinhado. Link externo com ↗ e texto "(abre em nova aba)" para leitor de tela |
| Etiqueta | Contexto: claro, escuro | texto estático ("projeto próprio"); não é controle |
| Menu | Formato: desktop, celular · Estado: padrão, seção atual, fechado, aberto | `<nav>` com `aria-current` na seção atual. No celular, **Disclosure** do APG: botão "menu"/"fechar" com `aria-expanded` e `aria-controls`. Esc fecha e devolve o foco ao botão |
| Seletor de idioma | Idioma atual: pt, en · Estado: padrão, hover, foco, ativo | dois links com `lang` e `hreflang`. O atual tem `aria-current="true"` e sublinhado; o outro usa a cor de apoio |
| Mídia | Tipo: vídeo, imagem · Estado: carregando, tocando, pausado, foco no controle, reduced-motion, erro, padrão | `<video muted loop playsinline>` com `poster`, carregado só quando entra na tela. Botão "pausar"/"tocar" com `aria-pressed`, conforme a WCAG 2.2.2. Se der erro, fica a imagem de capa. A informação vai também para o texto |
| Faixa animada (R-17) | rodando, pausada, foco no pausar, reduced-motion | lista de texto real (`<ul>`). A cópia duplicada para o loop leva `aria-hidden`. Botão de pausar conforme a WCAG 2.2.2 |
| Cartão de serviço | padrão, hover | linha de índice: `<li>` com h3, o texto, "para: …" e um botão secundário "pedir orçamento →" com o nome do serviço no nome acessível (por exemplo, "pedir orçamento de sistemas sob medida"). O ícone é decorativo (`aria-hidden`). O hover realça a linha; a prévia é decorativa. O foco fica no botão, com o anel padrão |
| Cartão de projeto | Mídia: imagem, vídeo · Estado: padrão, hover, foco, ativo | `<article>` com h3, problema, resultado, "feito com" e link "ver funcionando ↗". Sem demonstração, o link some (sem link quebrado). Rótulo "projeto próprio" sempre visível |
| Passo (R-18) | visível, antes de entrar | `<ol>` com o número no texto. A linha que liga os passos é decorativa (SVG com `aria-hidden`) |
| Conversa · painel | Formato: desktop, celular · Estado: pergunta com opções, pergunta de texto, resumo | **Dialog (modal)** do APG: `role="dialog"`, `aria-modal="true"` e `aria-labelledby` no título "vamos conversar". O foco vai para a primeira mensagem ou opção e fica preso no painel. Esc e × fecham e devolvem o foco ao botão que abriu. O fundo fica inerte (`inert`) |
| Conversa · cabeçalho | padrão, confirmar recomeçar | título h2, link "recomeçar" e botão "×" com `aria-label="fechar conversa"`. Antes de apagar, uma confirmação em linha (recomeçar ou cancelar). Cancelar devolve o foco ao link |
| Conversa · mensagem | Autor: assistente, cliente, digitando · Estado: entrando, pronto, reduced-motion | a lista fica num `role="log"` com `aria-live="polite"`. O "digitando" tem texto oculto "digitando…" e não é anunciado a cada ciclo |
| Conversa · opções / Chip · conversa | aparecendo, pronto, escolhido · padrão, hover, foco, ativo (escolhido), desativado | grupo de `<button>`s com rótulo do grupo igual à pergunta. Ao escolher, o chip vira o balão do cliente e o grupo some. Sem `radio`: a escolha envia na hora |
| Conversa · campo | vazio, foco, digitando, erro, desativado | `<textarea>` com `<label>` (visualmente oculto, igual à pergunta) e contador "N restantes" em `aria-describedby`. O erro tem ícone ⚠ e texto, fica em `aria-describedby` e é anunciado. Enviar é um `<button>` com `aria-label="enviar"` |
| Conversa · resumo | Destino: WhatsApp e e-mail, só e-mail (sem número) | cartão com h3 "Seu pedido", lista das respostas, aviso curto com link ao aviso de privacidade e botão "abrir no WhatsApp →" (link externo), com "prefiro e-mail" como alternativa. Sem número configurado, só o e-mail aparece |

## Contrato de cada tela

Para cada tela: o trabalho que ela faz, a ação principal, os estados registrados, as regras de largura, o que a torna fora do comum e o padrão comum que ela evita (regra "fugir do comum" de 2026-12-10).

### R-01 · Topo
- **Trabalho:** dizer em segundos quem é a Ivy e que problema ela resolve.
- **Ação principal:** "pedir orçamento →", que abre a conversa. Aparece e responde antes de qualquer mídia.
- **Estados:** celular (360), 320, tablet (768), 1024, desktop (1280) e 1440.
- **Responsivo:**
  - celular e tablet: o título quebra em três linhas, com a mídia entre a terceira e a quarta; "mais tempo." fica sobre uma tarja que se sobrepõe à borda inferior da mídia; o botão vai em largura total, abaixo da linha de apoio;
  - 1024 em diante: a mídia em pílula entra na linha de "manual," e o botão fica à direita da última linha;
  - 1440: a composição do 1280, com as mesmas margens.
- **Fora do comum:** título em escala extrema (112 px), com a mídia dentro da linha do título.
- **Evita:** texto à esquerda e imagem à direita.
- **Capturas:**
  - `R-01-topo-celular.png`, `R-01-topo-320.png` e `R-01-topo-tablet-768.png`;
  - `R-01-topo-1024.png`, `R-01-topo-desktop.png` e `R-01-topo-1440.png`.

### R-17 · Para quem eu trabalho
- **Trabalho:** o cliente se reconhecer nos tipos de negócio.
- **Ação principal:** nenhuma; a seção leva ao resto da página.
- **Estados:** rodando e pausada.
- **Responsivo:** a faixa ocupa a largura toda em qualquer tamanho; só a altura do texto muda.
- **Fora do comum:** faixa turquesa inclinada a −4° na costura entre o escuro e o claro, com botão de pausar.
- **Evita:** faixa de logos centralizada.
- **Capturas:** `R-17-para-quem-eu-trabalho-celular.png`, `-desktop.png` e `-faixa-pausada-celular.png`.

### R-14 · Serviços
- **Trabalho:** mostrar o catálogo de serviços (de 3 a 6) em linguagem de negócio.
- **Ação principal:** o botão "pedir orçamento →" de cada linha, que abre a conversa com o serviço já escolhido.
- **Sem exemplo:** a linha aparece sem o exemplo. Sem serviços, a seção e o item do menu somem.
- **Estados:** padrão no celular; hover no desktop, com a prévia.
- **Responsivo:**
  - celular: índice vertical em que o número e o ícone alternam de lado a cada linha;
  - desktop: escada, em que cada linha começa mais à direita, e uma prévia inclinada que segue o cursor (só com mouse, decorativa).
- **Fora do comum:** índice numerado de 01 a 04, com fios e ícones de traço.
- **Evita:** grade de cartões com ícone em círculo.
- **Capturas:** `R-14-servicos-celular.png` e `R-14-servicos-desktop-hover.png`.

### R-03 · Projetos
- **Trabalho:** provar com projetos próprios funcionando. Nunca apresentar um projeto próprio como de cliente.
- **Ação principal:** "ver funcionando ↗".
- **Estados:** padrão, projeto sem demonstração (o link some) e sem projetos.
- **Responsivo:**
  - celular: a mídia vai de borda a borda e alterna de lado, com o cartão sobreposto;
  - desktop: mosaico assimétrico, com o cartão sobreposto à borda da mídia e uma nota "Projetos próprios…" no vão.
- **Sem projetos:** a seção e o item "projetos" do menu somem; a captura mostra o menu aberto do celular.
- **Fora do comum:** mosaico assimétrico com o texto sobreposto à mídia.
- **Evita:** grade uniforme.
- **Capturas:**
  - `R-03-projetos-celular.png` e `R-03-projetos-desktop.png`;
  - `R-03-projetos-sem-demonstracao-celular.png` e `R-03-sem-projetos-menu-celular.png`.

### R-18 · Como eu trabalho
- **Trabalho:** tirar o medo de contratar, mostrando os quatro passos.
- **Ação principal:** nenhuma.
- **Estados:** visível. O estado "antes de entrar" está no componente Passo.
- **Responsivo:** a escada continua no celular, com recuos menores e palavras de 40 px.
- **Fora do comum:** escada de quatro palavras gigantes ligadas por uma linha turquesa que se desenha ao rolar.
- **Evita:** quatro ícones em linha.
- **Capturas:** `R-18-como-eu-trabalho-celular.png` e `-desktop.png`.

### R-19 · Sobre mim
- **Trabalho:** pôr uma pessoa real atrás do serviço.
- **Ação principal:** nenhuma.
- **Estados:** padrão, com imagem.
- **Responsivo:**
  - celular: retrato deslocado à direita, sangrando a borda, com a frase por cima do canto inferior;
  - desktop: retrato à direita com um recorte em degrau e a frase invadindo o recorte.
- **Fora do comum:** frase em display recortando a borda do retrato.
- **Evita:** foto redonda com biografia.
- **Capturas:** `R-19-sobre-mim-celular.png` e `-desktop.png`.

### R-06 · Vamos conversar (seção de contato)
- **Trabalho:** começar o pedido de orçamento ali mesmo.
- **Ação principal:** "começar a conversa →" ou um chip, que abre o painel já na resposta.
- **Alternativas:** "falar direto no WhatsApp ↗", só se houver número configurado; e o e-mail em texto com "copiar e-mail".
- **Estados:** padrão, sem JavaScript, e-mail copiado e erro ao copiar.
  - Sem JavaScript: os chips e o botão de conversa somem; ficam o WhatsApp e o e-mail.
  - E-mail copiado: o botão vira "✓ copiado" e há um aviso em `role="status"`.
  - Erro ao copiar: o e-mail fica selecionado, com uma instrução em `role="status"`.
- **Responsivo:**
  - celular: a pergunta e os chips vêm antes do botão;
  - desktop: as ações à esquerda e a pergunta com os chips à direita.
- **Fora do comum:** a seção já é o começo da conversa.
- **Evita:** formulário de contato.
- **Capturas:**
  - `R-06-contato-celular.png` e `R-06-contato-desktop.png`;
  - `R-06-contato-sem-javascript-celular.png`, `R-06-contato-email-copiado-celular.png` e `R-06-contato-erro-ao-copiar-celular.png`.

### R-16 e R-02 · Rodapé
- **Trabalho:** fechar a página com o aviso de privacidade, a troca de idioma e o e-mail.
- **Ação principal:** nenhuma.
- **Estados:** padrão.
- **Responsivo:** empilhado no celular e em uma linha no desktop.
- **Fora do comum:** "ivy gabriel" gigante, cortado pela borda inferior. É decorativo (`aria-hidden`), porque o nome já está no texto.
- **Evita:** rodapé de quatro colunas.
- **Capturas:** `R-16-rodape-celular.png` e `R-16-rodape-desktop.png`.

### R-06 · Conversa (painel)
- **Trabalho:** qualificar o pedido em cinco perguntas e montar a mensagem.
- **Ação principal:** "abrir no WhatsApp →", ou "abrir no e-mail →" quando não há número.
- **Estados (01 a 09, celular e desktop):**
  - 01 abertura: o painel crescendo do botão clicado;
  - 02 pergunta com chips;
  - 03 pergunta de texto, com contador;
  - 04 digitando;
  - 05 erro de resposta vazia;
  - 06 resumo com WhatsApp e e-mail;
  - 07 resumo só com e-mail;
  - 08 confirmar recomeçar;
  - 09 fechamento: o painel se recolhendo para o botão, que recebe o foco.
- **Responsivo:**
  - celular: o painel ocupa a tela toda e sobe de baixo;
  - desktop: painel de 440 px ancorado no botão que abriu, com o fundo escurecido e inerte.
- **Fora do comum:** o painel nasce do botão; os chips viram a resposta; o resumo é um cartão com o aviso.
- **Evita:** widget genérico de chat ou cópia de um assistente conhecido.
- **Fluxos navegáveis no Penpot:** "Orçamento · celular (botão do topo → resumo)" e "Orçamento · desktop (botão do topo → resumo)".
- **Capturas:** `R-06-conversa-01-abertura-celular.png` a `R-06-conversa-09-fechamento-desktop.png`, 18 arquivos.

### R-16 · Aviso de privacidade
- **Trabalho:** dizer em sete pontos quem recebe os dados, para quê, por onde passam, por quanto tempo e como pedir a exclusão.
- **Ação principal:** "← voltar para o início".
- **Estados:** pt e en, no celular e no desktop.
- **Responsivo:** uma coluna no celular e duas no desktop.
- **Texto provisório:** o prazo de guarda é "[prazo a definir]" até a pessoa decidir (pendência do R-16).
- **Fora do comum:** título em display e pontos numerados com fios.
- **Evita:** bloco de texto jurídico.
- **Capturas:** `R-16-aviso-de-privacidade-pt-celular.png`, `-en-celular.png`, `-pt-desktop.png` e `-en-desktop.png`.

### R-07 · Prévia ao compartilhar
- **Trabalho:** o link compartilhado no WhatsApp e no Instagram já mostrar a promessa.
- **Ação principal:** nenhuma; é uma imagem de 1200 × 630.
- **Estados:** pt e en.
- **Fora do comum:** repete a composição do topo (título extremo com a mídia na linha).
- **Evita:** cartão com logo centralizado.
- **Capturas:** `R-07-previa-pt.png` e `R-07-previa-en.png`.

## Limites do registro

- **Movimento:** o Penpot não mostra o movimento. Os tempos estão nos tokens e nas fichas da página "Identidade". A captura mostra um quadro só.
- **Anel de foco:** no Penpot, o anel é aproximado com um contorno. No código, use `outline` de 2 px com `outline-offset` de 2 px e a cor `*.foco` do contexto.
- **Curvas:** cada curva virou quatro tokens numéricos (o Penpot não tem tipo `cubicBezier`). No código, junte-as em `cubic-bezier()`.
- **Estados:** foram desenhados no celular (a seção mais apertada), exceto a conversa, que tem os dois formatos. No desktop, os mesmos estados seguem a composição do desktop da seção.
- **Larguras:**
  - o topo foi desenhado em 320, 360, 768, 1024, 1280 e 1440;
  - as outras seções, em 360 e 1280;
  - 768 usa a composição do celular com a margem de 40;
  - 1024 e 1440 usam a do desktop.
- **Conteúdo:** os textos marcados `[exemplo]` e as mídias com o rótulo "imagem · [exemplo]" ou "vídeo · [exemplo]" são marcadores de lugar. As proporções da mídia valem; o conteúdo, não.
- **Inglês:** só o aviso de privacidade e a prévia foram desenhados em inglês. As outras telas em inglês seguem a mesma composição, com o texto traduzido, e precisam caber nela.
