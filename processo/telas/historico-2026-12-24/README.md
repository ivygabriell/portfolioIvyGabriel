# Telas aprovadas

> **Histórico, sem efeito desde 2026-12-24.** A pessoa aprovou outra identidade nesse dia, e o registro que vale é o `processo/telas/README.md`. Os caminhos citados aqui são os desta pasta. O último código com a "Bancada" está na etiqueta `bancada-2026-12-24`.

O registro do desenho aprovado pela pessoa (decisões 015 e 023 do método). É a fonte do desenho: o código segue só o que está aqui. A cada aprovação, o Designer acrescenta, num PR, uma captura por prancheta e estado, a data e onde está o original, e atualiza o `tokens.json` e o catálogo `design-system.md`. Toda mudança de desenho começa no FigCraft e neste registro, antes do código.

**Onde está o desenho (desde 2026-12-20, issue #92):** no FigCraft, arquivo "Site Ivy Gabriel.figcraft", na pasta de agentes do FigCraft. Ele foi importado do arquivo "New File 8" do Penpot, com as 5 páginas e os mesmos nomes de prancheta, e os tokens viraram variáveis da coleção "Tokens" (conferência na issue #92; o procedimento reproduzível é a issue #95). Nas linhas "Original" e nas colunas "Prancheta no Penpot" abaixo, o link é histórico da aprovação: a mesma prancheta está no FigCraft, com o mesmo nome. Neste registro, "só no arquivo do desenho" quer dizer o arquivo do FigCraft e o `.penpot` exportado, ambos na pasta de agentes, fora do repositório.

## Identidade "Bancada" · aprovada em 2026-12-19

Original: arquivo "New File 8" no Penpot, página "Identidade · v1" ([abrir](https://design.penpot.app/?screen=workspace&team-id=42288968-6e5e-808d-8008-f7ae72f29cd1&file-id=d8b5dc91-8a10-80c6-8009-1b37539607a2&page-id=e9ede83f-f783-80c0-8009-1eeaf8727662)). O link abre a página; cada prancheta se acha pelo nome da última coluna.

| Prancheta | Requisitos | Captura | Prancheta no Penpot |
|---|---|---|---|
| 01 · Cores | R-01, R-36 a R-39 | `identidade-01-cores.png` | "01 · Cores" |
| 02 · Letras e espaço | R-01 | `identidade-02-letras-e-espaco.png` | "02 · Letras e espaço" |
| 03 · Nome gigante com avatar · 1280 | R-01 | `../historico-2026-12-19/identidade-03-nome-gigante-1280.png` (substituída) | "03 · Nome gigante com avatar · 1280" |
| 03 · Nome gigante com avatar · 360 | R-01 | `../historico-2026-12-19/identidade-03-nome-gigante-360.png` (substituída) | "03 · Nome gigante com avatar · 360" |
| 04 · Bots | R-38 | `identidade-04-bots.png` | "04 · Bots" |
| 05 · Peças do sistema · v2 | R-36, R-37, R-38 | `identidade-05-pecas-do-sistema-v2.png` | "05 · Peças do sistema · v2" |
| 06 · Componentes | R-01, R-06, R-38, R-39 | `identidade-06-componentes.png` | "06 · Componentes" |
| 07 · Movimento | R-36 a R-38 | `identidade-07-movimento.png` | "07 · Movimento" |

- A prancheta "05 · Peças do sistema · v1 · substituída pela v2" fica no arquivo do desenho só como histórico e não tem captura aqui.
- As capturas da prancheta 03 mostram o marcador "avatar a definir". A versão com a foto está só no arquivo do desenho e entra neste registro depois da verificação de dados pessoais (T04, issue #55).
- **O que as telas substituíram (2026-12-20):**
  - as duas capturas da prancheta 03 foram para `../historico-2026-12-19/`: o avatar cresceu, e o topo agora segue as capturas 1, 3, 5, 7 e 8 das telas;
  - na captura 06, os botões de som e de pausa não valem mais, e o resto (botões, link e etiquetas) continua;
  - na captura 07, a menção ao botão de pausa não vale mais, e os cinco efeitos continuam.
- Tokens: `tokens.json`, a exportação DTCG dos tokens do Penpot (53 primitivos e 40 semânticos, dimensões em px; com as telas, em 2026-12-20, entraram `raio.2`, `traco.modulo`, cinco semânticos e o conjunto `movimento`). Catálogo, fontes, contraste e regras: `design-system.md`.

## Telas · aprovadas em 2026-12-20

A pessoa aprovou as telas completas em 2026-12-20, na sessão da Lead. A aprovação cobre a página "D2 · Telas" em 1280, 768 e 360, com as variações 1A, 2A, 3A, 4B e 5A, o avatar maior e sem botão de pausa, de som ou de tema (requisitos nos PRs #84 a #87).

Original: arquivo "New File 8" no Penpot, página "D2 · Telas" ([abrir](https://design.penpot.app/?screen=workspace&team-id=42288968-6e5e-808d-8008-f7ae72f29cd1&file-id=d8b5dc91-8a10-80c6-8009-1b37539607a2&page-id=c504dfaf-2ca6-8076-8009-1f328fdb6188)). As regras, os componentes novos e o fechamento das pendências da issue #51 estão em `design-system.md`, seção "Telas".

Leia nesta ordem. A página é uma só, de cima para baixo; as partes 1 e 2 de cada largura se emendam.

| # | Captura | O que mostra | Requisitos | Prancheta no Penpot |
|---|---|---|---|---|
| 1 | `tela-1280-1-topo-e-projetos.png` | desktop: topo, projetos, simulação (201), fluxo, Logs e "Quem constrói" | R-01, R-03, R-36 a R-39 | "Tela · 1280 · parte 1 · topo e projetos" |
| 2 | `tela-1280-2-habilidades-a-rodape.png` | desktop: habilidades, experiência, sobre mim e certificações, contato e rodapé | R-05, R-06, R-11, R-12, R-19, R-36 | "Registro · Tela · 1280 · parte 2 · habilidades a rodapé" |
| 3 | `tela-768-1-topo-e-projetos.png` | tablet: o mesmo da 1, com a simulação no 402 | R-01, R-03, R-36 a R-39 | "Tela · 768 · parte 1 · topo e projetos" |
| 4 | `tela-768-2-habilidades-a-rodape.png` | tablet: o mesmo da 2 | R-05, R-06, R-11, R-12, R-19, R-36 | "Registro · Tela · 768 · parte 2 · habilidades a rodapé" |
| 5 | `tela-360-1-topo-e-projetos.png` | celular: o mesmo da 1, com a simulação antes do envio | R-01, R-03, R-36 a R-39 | "Tela · 360 · parte 1 · topo e projetos" |
| 6 | `tela-360-2-habilidades-a-rodape.png` | celular: o mesmo da 2 | R-05, R-06, R-11, R-12, R-19, R-36 | "Registro · Tela · 360 · parte 2 · habilidades a rodapé" |
| 7 | `tela-dobra-en-1280x720.png` | o topo em inglês, sem rolar, no desktop | R-01, R-02 | "Dobra em inglês · 1280×720" |
| 8 | `tela-dobra-en-360x640.png` | o topo em inglês, sem rolar, no celular | R-01, R-02 | "Dobra em inglês · 360×640" |
| 9 | `tela-menu-aberto-360.png` | o menu aberto no celular | R-01 | "Menu aberto · 360" |
| 10 | `tela-menu-aberto-768.png` | o menu aberto no tablet | R-01 | "Menu aberto · 768" |
| 11 | `tela-404-360-pt.png` | página não encontrada, celular | R-30 | "404 · 360 · pt" |
| 12 | `tela-404-1280-pt.png` | página não encontrada, desktop | R-30 | "404 · 1280 · pt" |
| 13 | `tela-404-1280-en.png` | página não encontrada em inglês | R-02, R-30 | "404 · 1280 · en" |
| 14 | `tela-previa-1200x630-pt.png` | imagem de prévia do link | R-07 | "Imagem de prévia · 1200×630 · pt" |
| 15 | `tela-previa-1200x630-en.png` | imagem de prévia do link em inglês | R-02, R-07 | "Imagem de prévia · 1200×630 · en" |
| 16 | `tela-estados-1280.png` | os estados: simulação, sem JavaScript, movimento reduzido, copiar e-mail, faltas e bots | R-01, R-02, R-03, R-05, R-06, R-12, R-19, R-36 a R-39 | "Estados · 1280" |
| 17 | `notas-quem-constroi.png` | 1A · Linha de montagem, quadro a quadro, e notas | R-38 | "Notas · Quem constrói" |
| 18 | `notas-habilidades.png` | 2A · Bancada de módulos | R-11, R-36 | "Notas · Habilidades" |
| 19 | `notas-experiencia.png` | 3A · Rolo de Logs | R-05, R-36 | "Notas · Experiência" |
| 20 | `notas-sobre-mim.png` | 4B · Crachá | R-19, R-36 | "Registro · Notas · Sobre mim" |
| 21 | `notas-rodape.png` | 5A · Fim da linha | R-36, R-38 | "Notas · Rodapé · Fim da linha" |

**Conteúdo real fora do registro.** O repositório é público, e o conteúdo real só entra depois da verificação de dados pessoais (T04, issue #55). As pranchetas originais da parte 2 e as notas de "Sobre mim" mostram o conteúdo real da pessoa e ficam só no arquivo do desenho. As capturas 2, 4, 6 e 20 vêm de cópias, na página "D2 · Registro" do mesmo arquivo, em que só o conteúdo mudou:
- o texto sobre a pessoa, as soft skills ("Qualidade A" a "E"), o prêmio ("Xº lugar no Evento Exemplo", "00 horas de exemplo", "Prêmio de exemplo"), o link do post, o emissor e as horas dos cursos e os 25 temas ("Tema 01" a "Tema 25") são textos de exemplo, com o mesmo número de linhas;
- o avatar continua o marcador "avatar a definir", e o e-mail é `ivy@exemplo.test`;
- LinkedIn e GitHub são só rótulos, sem endereço;
- o nome, o título e o nicho ficam como estão: já estão no repositório;
- a lista de habilidades entra como está, nas capturas e no catálogo: são nomes de tecnologia e idiomas, previstos no despacho. "Claude Code" fica, porque é nome de ferramenta e aparece em outros arquivos daqui. A pessoa confere cada item antes de publicar (R-11).

O layout, as cores e o movimento das cópias são os das originais. Se uma prancheta original mudar, a cópia muda junto antes de uma nova captura.

**Divergências conhecidas das capturas.** Quando a captura e o `design-system.md` discordam, vale o catálogo.
- **Medidas do catálogo:** o nome fluido, os tamanhos de letra, os espaços e os textos de acessibilidade seguem o `design-system.md`, mesmo onde as pranchetas mostram outro valor.

**Correções de 2026-12-20 (issue #90).** No FigCraft, nas pranchetas de origem, e exportadas de novo do FigCraft (escala 1) com os mesmos nomes de arquivo: capturas 1, 3, 5, 9, 10 e 21.
- **"Planejada"** fica só nos passos 4 e 5 (fila e IvyRisk), como na tabela da "Versão em texto": na 1 (1280), em cima das peças dos dois passos, e não nas ligações; na 5 (360), saiu do passo 6 e foi para o 5.
- **Passo 7 do 402:** no rolo de Logs da 3 (768), o envelope leva o selo ✕ em `estado.erro`, igual ao texto "✕ 7 · 402".
- **Menu aberto:** nas 9 e 10, o idioma fica no cabeçalho, como nas outras telas, e a lista do menu não o repete.
- **"Voltar ao topo":** a nota de acessibilidade da 21 diz que rolagem e foco vão ao h1 (`tabindex="-1"`), como no catálogo.
- **Tokens:** as 93 variáveis da coleção "Tokens" estão no grupo "Tokens/", inclusive as 7 criadas na migração. O conjunto `movimento` fica só no `tokens.json`.
- **Componentes:** a "peça · req" pequena da prancheta "Tela · 360 · parte 2" e a da cópia no "D2 · Registro" eram as duas cópias soltas da importação. Viraram instâncias da principal, com o mesmo visual; a captura 6 não mudou e não foi exportada de novo.

**Outras notas:**
- Em 2026-12-20 a pessoa escolheu cinco variações (página "D2 · Variações"): 1A Linha de montagem (quem constrói), 2A Bancada de módulos (habilidades), 3A Rolo de Logs (experiência), 4B Crachá (sobre mim) e 5A Fim da linha (rodapé). As regras estão em `design-system.md`, "Variações escolhidas".
- Ajustes finais da pessoa (2026-12-20): avatar maior no topo, sem botão de pausa (R-38), sem botão de som (R-39) e só tema claro. O cabeçalho ficou só com as seções e o idioma. Detalhes em `design-system.md`, "Ajustes finais".
- A experiência usa o texto provisório do R-05 (PR #85): cargo e uma frase, sem período, vínculo, empresa nem resultado. Não é conteúdo de exemplo: é o que a pessoa já confirmou.
- Os projetos, a simulação e as falas dos bots são conteúdo de exemplo e dizem isso. O conteúdo real vem na T18.
- O marcador "avatar a definir" fica em português também nas telas em inglês: é marcador de desenho, não texto do site.
- As pranchetas "Prévia · … · topo e projetos" da primeira rodada viraram as "Tela · … · parte 1" e não têm captura própria.

## Histórico

- `../historico-2026-12-19/` guarda as capturas da identidade que as telas de 2026-12-20 substituíram: o nome gigante com o avatar menor (prancheta 03). Não construa a partir delas.
- `../historico-2026-12-10/` guarda as telas, o catálogo e os tokens da versão de venda de serviços, sem efeito desde 2026-12-15. Não construa a partir deles.
