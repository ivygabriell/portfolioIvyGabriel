# Telas aprovadas

O registro do desenho aprovado pela pessoa (decisões 015 e 023 do método). É a fonte do desenho: o código segue só o que está aqui. Toda mudança de desenho começa neste registro, antes do código.

## Página de 2026-12-24

A pessoa aprovou a página inteira em 2026-12-24, do topo ao rodapé, e decidiu estrear com ela no lugar da "Bancada".

- **Original:** `topo-ab/v1.html`, um protótipo em HTML na pasta de agentes do FigCraft (`~/Documents/ArtCraft/Agents/FigCraft`). Ele tem a foto e o conteúdo real, por isso não entra neste repositório.
- **Regras, componentes, contraste e movimento:** `design-system.md`.
- **Tokens:** `tokens-identidade-nova.json`. O `tokens.json` ainda é o da "Bancada", que o código de hoje usa; a base da identidade nova troca os dois.
- **Falta, no PR 2 da issue #188:** 768, menu aberto, 404, imagem de prévia, estados e o desenho no FigCraft.

### Capturas

Cada nome termina na largura, `-1280.png` ou `-360.png`. **`parado`** é a seção com movimento reduzido, que é também a página sem JavaScript. A exceção é Projetos: sem JavaScript, os quatro detalhes ficam abertos, e a captura mostra só o primeiro.

| Seção | Requisitos | Parado | Com movimento |
|---|---|---|---|
| Topo | R-01 | `01-topo-parado` | `01-topo-abertura` · `01-topo-movimento` |
| Projetos | R-03 | `02-projetos-parado` | `02-projetos-segundo-aberto` |
| Ecossistema | R-37 | `03-ecossistema-parado` | `03-ecossistema-parada-1`, `-2` e `-3` · `03-ecossistema-mapa` |
| Quem constrói | R-38 | `04-quem-constroi-parado` | `04-quem-constroi-letras-caidas` |
| Habilidades | R-11 | `05-habilidades-parado` | `05-habilidades-aberta` · `-baguncada` · `-categoria` |
| Experiência | R-05 | `06-experiencia-parado` | `06-experiencia-porta-1` e `-2` (só em 1280) |
| Sobre mim | R-19 | `07-sobre-mim-parado` | o balanço está descrito no catálogo |
| Certificações | R-19 | `08-certificacoes-parado` | `08-certificacoes-desenrolando` |
| Contato | R-06 | `09-contato-parado` | `09-contato-curriculo` · `-linkedin` · `-github` |
| Rodapé | R-06 | `10-rodape-parado` | `10-rodape-bot` · `10-rodape-decolagem` |

### O que as capturas têm de diferente da página aprovada

Saíram de uma cópia do protótipo, com o mesmo desenho e:

- **Conteúdo fictício,** de `tests/fixtures/conteudo/`: projetos, habilidades, experiência, sobre mim, prêmio, certificações, e-mail e links. O retrato é o marcador "avatar a definir". Ficam o nome, o título e os nomes dos quatro projetos no Ecossistema, que já estão no repositório.
- **Habilidades abre montada,** e o botão diz "Bagunçar" (decisão da pessoa em 2026-12-24).
- **Duas correções de contraste:** as barras `/` do topo e o contorno da letra mostarda em "Quem constrói".
- **Estado parado arrumado:** os bots olham para a frente (R-38); o Ecossistema mostra o mapa e as quatro frases sem vazios; Habilidades usa a grade da caixa montada.
- **Conteúdo de outro tamanho:** o nome de projeto comprido quebra antes do disco, e o e-mail cabe na largura.

## Histórico

Não construa a partir destas pastas:

- `historico-2026-12-24/`: a identidade "Bancada" e as telas de 2026-12-20. O código dela está na etiqueta `bancada-2026-12-24`.
- `historico-2026-12-19/`: as capturas que as telas de 2026-12-20 substituíram.
- `historico-2026-12-10/`: a versão de venda de serviços.
