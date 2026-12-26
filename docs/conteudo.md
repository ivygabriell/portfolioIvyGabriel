# Como editar o conteúdo do site

Todo o texto do site fica na pasta `conteudo/`. Para mudar o site, você mexe só nessa pasta. Nenhum componente precisa mudar (R-04).

> **O repositório é público, e o histórico não se apaga.** Tudo o que você escreve em `conteudo/` pode ser lido, mesmo o que o site não mostra: os rascunhos com `exemplo: true`, os comentários e o nome dos arquivos.

## Onde fica cada coisa

```
conteudo/
  site.ts          topo, sobre mim, contato, categorias de habilidades, Ecossistema e Quem constrói
  projetos/        um arquivo por projeto
  experiencias/    um arquivo por experiência
  habilidades/     um arquivo por habilidade
  certificacoes/   um arquivo por certificação
```

- **O nome do arquivo é o id do item.** Use só letras minúsculas, números e hífen: `loja-virtual.ts`, e não `Loja Virtual.ts`.
- **Acrescentar** um item é criar um arquivo na pasta dele. **Remover** é apagar o arquivo. Se o projeto for uma parada do Ecossistema, apague também a parada dele em `site.ts`.
- Cada arquivo traz o texto nos dois idiomas, `pt` e `en`. Se faltar um deles, o build falha.
- Nomes de tecnologias não se traduzem: escreva só `'Java'`, sem `pt` e `en`.

## Passo a passo: acrescentar um projeto

1. Copie um arquivo de `conteudo/projetos/` e dê ao novo o nome do projeto, por exemplo `conteudo/projetos/meu-projeto.ts`.
2. Troque os textos. Os campos estão na tabela abaixo.
3. Apague a linha `exemplo: true` quando o texto estiver pronto. Enquanto for rascunho, deixe-a: a produção recusa o arquivo.
4. Rode `AMBIENTE=previa npm run build`. Se algo estiver errado, a mensagem diz o arquivo e o campo:

   ```
   Build: o conteúdo tem problemas:
   conteudo/projetos/meu-projeto.ts: titulo.en: obrigatório, e está faltando
   ```

## Quando o build aponta um erro

- **As listas contam a partir do zero.** `paradas[0]` é a primeira parada, `paradas[1]` é a segunda, e `grupos[0].temas[2]` é o terceiro tema do primeiro grupo.
- **"não deu para ler"** é um erro de escrita, e a mensagem diz a linha. Quase sempre falta uma vírgula no fim da linha anterior ou uma aspa, ou uma palavra ficou sem aspas, como `estado: concluido`. Só os números, `true` e `false` vão sem aspas.
- **Um texto com apóstrofo vai entre aspas duplas:** `en: "I'm the one who decides."`, e não `en: 'I'm the one who decides.'`.
- **Cada texto fica numa linha só.** Não aperte Enter no meio dele. No sobre mim, cada parágrafo é um item da lista.
- **Corrija e rode de novo.** Às vezes um erro só aparece depois que outro é corrigido.

## Passo a passo: mudar uma habilidade de categoria

1. Abra o arquivo da habilidade, por exemplo `conteudo/habilidades/java.ts`.
2. Troque `categoria` pelo id de outra categoria. As categorias ficam em `conteudo/site.ts`, em `habilidades.categorias`.
3. Troque `ordem` pela posição do item na categoria nova (veja "A ordem na página", abaixo).
4. Para criar uma categoria, acrescente `{ id: 'banco-de-dados', nome: { pt: 'Banco de dados', en: 'Databases' }, icone: 'banco' }` nessa lista. O id usa só letras minúsculas sem acento, números e hífen. O `icone` é opcional (veja "Categoria de habilidades", abaixo).
5. Para a categoria dizer que os itens são ligados em rede, acrescente `rede: true` nela. Só uma categoria pode ter a rede.
6. Rode `AMBIENTE=previa npm run build`.

Uma categoria sem nenhuma habilidade não aparece na página; sem nenhuma habilidade, a seção e o item do menu somem.

## O currículo em PDF

O currículo não fica na pasta `conteudo/`: são dois arquivos em `public/curriculo/`, um por idioma, sempre com estes nomes:

```
public/curriculo/
  pt.pdf   o currículo em português
  en.pdf   o currículo em inglês
```

- **Trocar o currículo** é trocar o arquivo pelo novo, com o mesmo nome. O botão, no topo, no menu e no contato, já leva a ele.
- **Sem um deles**, o botão some só naquele idioma, nos três lugares. O Contato fica no cabeçalho e no menu, e não depende do currículo. Sem os dois, ou sem a pasta, o site vai ao ar sem o botão.
- **Quem baixa** recebe um arquivo com o seu nome, tirado do `topo.nome`: `ivy-gabriel-curriculo-pt.pdf` e `ivy-gabriel-resume-en.pdf`.
- **O build falha**, dizendo o arquivo e o que fazer, se houver na pasta um arquivo com outro nome (também `PT.pdf`, com maiúsculas), uma subpasta, um atalho no lugar do arquivo ou algo que não seja um PDF.

O repositório é público, e o histórico não se apaga: antes de pôr o PDF, confira os dados dele.

- **O telefone pode aparecer** no texto da página, e precisa ser o mesmo número nos dois PDFs. Escreva numa destas formas, numa linha só: `(DD) 9NNNN-NNNN`, `DD 9NNNN-NNNN`, `+55 (DD) 9NNNN-NNNN` ou `+55 DD 9NNNN-NNNN`. Só com dígitos, ou com o `+55` dentro dos parênteses, falha.
- **Trocar o número depois** que ele estiver no site faz a verificação do Pull Request falhar, porque os dois ficariam no histórico público para sempre. Isso é uma decisão sua, e não um ajuste. Quando for trocar, avise a Lead antes de pôr o PDF novo: ela abre uma issue, e a troca entra num Pull Request com a mudança da regra, que você aprova. O número antigo continua no histórico.
- **Deixe o número longe de outros números**: numa linha só dele ou separado por `|`. Com um ano, uma idade ou outro número logo antes ou depois (`2024 (DD) 9NNNN-NNNN`; `(DD) 9NNNN-NNNN, 25 anos`), falha.
- **Antes do número**, escreva `Telefone:` ou nada: `Tel:` e `WhatsApp:` são lidos como o começo de um link e falham.
- **O telefone não pode ser um link** (de ligar ou do WhatsApp) nem estar no título, nos comentários ou num campo de formulário do PDF.
- **Endereço e documento não entram.** A verificação acusa o CPF e o e-mail fora da lista, mas não reconhece um endereço, um telefone escrito pela metade ou o que está dentro de uma imagem: isso só você confere.
- **O PDF fica só nesta pasta.** Um PDF ou um atalho (link simbólico) em outro lugar de `public/` faz o build falhar.

O `npm run check:dados-pessoais` lê os PDFs inteiros e acusa o que achar, sem mostrar o número.

## A imagem de prévia do link

Quando alguém cola o endereço do site no LinkedIn ou no WhatsApp, aparece uma imagem com o seu nome, três bots, o título e uma linha com o nível, as tecnologias e a modalidade. São dois arquivos, um por idioma, desenhados por um comando:

```
public/midia/
  previa-pt.png
  previa-en.png
```

**Rode o comando depois de mudar o nome, o título, o nível, as tecnologias ou a modalidade do topo**, em `conteudo/site.ts`:

```
npm run imagem-de-previa
```

- **Precisa do navegador dos testes.** Se for a primeira vez na máquina, rode antes `npm run navegadores`.
- **Envie as duas imagens** no mesmo commit do texto. Se você esquecer, um teste falha e diz qual comando rodar, e a produção não publica a imagem velha.
- **Não troque o arquivo à mão.** O que está escrito na imagem fica guardado também dentro do arquivo, e o build recusa um PNG sem esse texto, danificado ou com outra informação guardada, como data ou lugar.
- **O nome se ajusta:** a primeira palavra vai numa linha e o resto em outra, e cada linha diminui até caber. O comando só confere a largura: abra a imagem e olhe se um acento ou uma cedilha do sobrenome não encosta no texto de cima ou de baixo, e se todas as letras saíram na fonte do site.
- **Um título ou uma linha comprida demais** para o desenho faz o comando falhar, dizendo qual é.
- **Rode de novo se o desenho mudar:** as cores, a fonte ou o bot. Nenhum teste avisa, porque a conferência compara só o texto.
- **Mantenha os dois arquivos.** Se faltar um, o teste falha. O build ainda funciona: a prévia daquele idioma sai só com o título e a descrição, sem imagem quebrada.

O título e a descrição da prévia, os mesmos que aparecem nos buscadores, saem do topo sozinhos: não há nada para escrever.

## A foto do topo

A foto do retrato é um arquivo só, sempre com este nome:

```
public/midia/
  retrato.webp
```

- **Sem o arquivo**, o círculo laranja continua com "avatar a definir". Com ele, a foto aparece nas duas páginas, e o texto alternativo sai do `topo.nome`: "Foto de …" e "Photo of …".
- **Tamanho:** quadrada, com 800 × 800 px e até 100 KB. O site a recorta em círculo: deixe o rosto no meio, com folga nos cantos, e sem margem vazia em volta. De uma foto que não é quadrada, só o meio aparece.
- **O build falha**, dizendo o que fazer, se o arquivo não for um WebP de verdade, passar de 100 KB ou tiver outro nome que comece com "retrato", como `retrato.jpg` ou `retrato (1).webp`. Um arquivo com um nome bem diferente, como `foto.webp`, não é reconhecido: o círculo continua com o marcador.
- **Tire os metadados antes de pôr o arquivo aqui.** Uma foto de celular guarda o lugar, a data e o aparelho, e o repositório é público: o histórico não se apaga. Exporte uma cópia sem essas informações e rode `npm run check:dados-pessoais` antes do commit. Ele acusa o lugar, mas não a data nem o aparelho: isso só você confere.
- **Com o conteúdo das fixtures** (`CONTEUDO=tests/fixtures/conteudo`), o site mostra o marcador mesmo com o arquivo na pasta. Assim, a sua foto não entra nos testes nem nas capturas.

## A ordem na página

Nas habilidades, nos projetos, nas experiências e no Ecossistema, a ordem não depende do nome dos arquivos. Nas certificações, depende.

- **Habilidades:** as categorias aparecem na ordem da lista `habilidades.categorias`, em `site.ts`. Dentro de cada categoria, os itens seguem o campo `ordem`: `1` vem primeiro. Dois itens da mesma categoria não podem ter a mesma `ordem`. Para pôr um item no meio, você pode pular números (`10`, `20`, `30`) e usar `15` depois.
- **Projetos:** os destaques (`destaque: true`) vêm primeiro e, entre eles, os de finanças (`financas: true`). Fora dos destaques, `financas` não muda a ordem. Depois, do mais recente ao mais antigo, pelo `fim`: o projeto sem `fim` conta como em andamento, qualquer que seja o `estado`, e vem antes dos terminados. Por isso, ponha o `fim` em todo projeto `concluido` ou `arquivado`. O projeto sem `inicio` vem depois dos que têm. Com o mesmo `fim`, vem primeiro o `inicio` mais novo. Com as mesmas datas, vale a ordem alfabética do título em português, a mesma nas duas páginas. As mesmas regras valem entre os destaques.
- **Experiências:** as de `desenvolvimento` vêm antes das de `suporte`. Em cada área, da mais recente à mais antiga, pelo `fim`: a que ainda corre (com `inicio` e sem `fim`, ou com `atual: true`) vem antes das terminadas, e a que não tem data nenhuma vem por último. Com o mesmo `fim`, vem primeiro o `inicio` mais novo. Com as mesmas datas, vale a ordem alfabética do papel em português.
- **Ecossistema:** a ordem é a da lista `ecossistema.paradas`, em `site.ts`.
- **Certificações:** os emissores, os grupos e os temas seguem os arquivos, em ordem alfabética do nome, e a lista `grupos` de cada um. Renomear um arquivo pode mudar a ordem na página.

## Nome de cliente ou de empresa

O nome de um cliente ou de uma empresa só entra no site com a autorização registrada: o dia e a forma em que a pessoa permitiu. Sem ela, o build falha.

```ts
cliente: {
  nome: 'Nome do cliente',
  autorizacao: { data: '2026-01-15', forma: 'por e-mail' },
},
```

No projeto, o campo é `cliente`; na experiência, `empresa`. O build só confere esses campos: não escreva o nome do cliente nem o da empresa em nenhum outro texto, como o título, o `resumo`, os `itens` ou as frases, nem nos comentários ou no nome do arquivo.

A `forma` diz só o canal, como `'por e-mail'` ou `'por contrato'`. Não escreva quem autorizou nem o contato dessa pessoa: o repositório é público e o histórico não se apaga. A prova da autorização, como o e-mail, fica guardada fora do repositório. A autorização não aparece no site: as páginas recebem só o `nome`.

## Os links

Todo link começa com `https://`. Quando você copia um endereço, as redes põem nele parâmetros de rastreamento, e um deles pode dizer quem o copiou. Por isso o build confere:

- **LinkedIn, GitHub, repositório, certificado e prêmio** não levam `?` nem `#`: apague do sinal em diante. Também não levam `utm_` em nenhuma parte. Se o certificado só abre com o `?`, deixe o `link` de fora.
- **A demonstração** pode levar `?` e `#`, porque às vezes o endereço precisa deles, mas não estes parâmetros de rastreamento: `fbclid`, `gclid`, `igshid`, `si`, `trk`, `rcm` e todos os que começam com `utm_`. Apague só o parâmetro e o valor dele.
- **Nenhum link** leva um `@` antes do nome do site, como `https://site@outro`: quem lê vê um site, e o navegador abre outro. O `@` depois do nome do site, como em `https://site/@pessoa`, pode.

Depois de apagar, abra o endereço para ver se ele ainda funciona. Use o endereço final, e não um link encurtado, que pode pôr o rastreamento de volta. O build conhece só os parâmetros desta lista: se vir outro parecido na demonstração, apague também.

## Os campos

Os campos com "não" na coluna "Obrigatório" podem ficar de fora. Depois de cada tabela há um exemplo com todos os campos: copie dele o que precisar, e troque os textos e os nomes. Nos arquivos de item, `exemplo: true` marca o rascunho, que a produção recusa.

**`site.ts`**

| Campo                                          | Obrigatório | O que é                                                                                                                                                            |
| ---------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `topo.nome`                                    | sim         | seu nome                                                                                                                                                           |
| `topo.titulo`, `topo.nivel`, `topo.modalidade` | sim         | título, nível e modalidade, nos dois idiomas                                                                                                                       |
| `topo.frase`                                   | sim         | a frase curta do topo, com até 90 caracteres em cada idioma. Ela continua o título, na mesma linha: comece com minúscula, como "com foco em sistemas financeiros." |
| `topo.foco`                                    | sim         | o foco em sistemas financeiros                                                                                                                                     |
| `topo.prompt`                                  | não         | a linha com cara de terminal, como "construo com Spring e React", com até 40 caracteres em cada idioma                                                             |
| `topo.tecnologias`                             | não         | as tecnologias do topo, na ordem em que aparecem, sem repetir; aparecem também na imagem de prévia e na descrição para os buscadores                               |
| `sobreMim.texto`                               | não         | o texto do "sobre mim": de 1 a 3 parágrafos, com até 400 caracteres somados em cada idioma                                                                         |
| `sobreMim.softSkills`                          | sim         | a lista, que pode ficar vazia: `[]`                                                                                                                                |
| `sobreMim.premio`                              | não         | o prêmio (veja a tabela abaixo)                                                                                                                                    |
| `contato.email`                                | sim         | o e-mail profissional; sem ele o site não vai ao ar                                                                                                                |
| `contato.linkedin`, `contato.github`           | não         | links sem `?` nem `#` (veja "Os links")                                                                                                                            |
| `habilidades.categorias`                       | sim         | as categorias (veja a tabela abaixo)                                                                                                                               |
| `ecossistema`                                  | não         | os projetos por onde um pagamento passa (veja a tabela abaixo)                                                                                                     |
| `quemConstroi`                                 | sim         | a mensagem sobre IA e os quatro bots (veja a tabela abaixo)                                                                                                        |

```ts
topo: {
  nome: 'Nome de Exemplo',
  titulo: { pt: 'Full Stack Developer', en: 'Full Stack Developer' },
  nivel: { pt: 'júnior', en: 'junior' },
  modalidade: { pt: 'remoto ou híbrido', en: 'remote or hybrid' },
  frase: { pt: 'com foco em sistemas financeiros.', en: 'focused on financial systems.' },
  foco: { pt: 'sistemas financeiros', en: 'financial systems' },
  prompt: { pt: 'construo com Spring e React', en: 'I build with Spring and React' },
  tecnologias: ['Java', 'React'],
},
sobreMim: {
  // Cada item da lista é um parágrafo.
  texto: [
    { pt: 'Quem eu sou.', en: 'Who I am.' },
    { pt: 'Como eu trabalho.', en: 'How I work.' },
  ],
  softSkills: [{ pt: 'Comunicação', en: 'Communication' }],
},
contato: {
  email: 'contato@exemplo.test',
  linkedin: 'https://exemplo.test/linkedin',
  github: 'https://exemplo.test/github',
},
```

**Prêmio** (`sobreMim.premio`)

| Campo       | Obrigatório | O que é                                                                                                                    |
| ----------- | ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `colocacao` | sim         | um número: `2` vira "2º lugar" em português e "2nd place" em inglês                                                        |
| `evento`    | sim         | o evento, nos dois idiomas, com a preposição, porque continua o título: `'no Evento de Exemplo'` e `'at the Sample Event'` |
| `duracao`   | sim         | quanto durou, nos dois idiomas, como `'24 horas'`                                                                          |
| `frase`     | sim         | o que foi feito, numa frase, nos dois idiomas; vem depois da duração e dos dois-pontos                                     |
| `valor`     | sim         | o que foi ganho, nos dois idiomas, sem ponto no fim, como `'Prêmio de exemplo'`                                            |
| `link`      | não         | a sua publicação sobre o prêmio, começando com `https://` e sem nada do `?` ou do `#` em diante                            |

```ts
premio: {
  colocacao: 2,
  evento: { pt: 'no Evento de Exemplo', en: 'at the Sample Event' },
  duracao: { pt: '24 horas', en: '24 hours' },
  frase: { pt: 'o que foi feito, numa frase.', en: 'what was done, in one sentence.' },
  valor: { pt: 'Prêmio de exemplo', en: 'Sample prize' },
  link: 'https://exemplo.test/publicacao',
},
```

- O nome do time não tem campo, porque a página não o mostra (R-19). Não o escreva nos outros textos nem nos comentários do arquivo, que também são públicos.
- Abra a publicação antes e confira se ela não expõe colegas que não autorizaram.

Como o sobre mim aparece: o que falta some, sem buraco. O crachá mostra o `topo.nome`, o `topo.titulo` e as `softSkills`; sem elas, fica com o rosto, o nome e o título. Sem `texto` ou sem `premio`, só aquela parte some; sem `link`, só o link. Sem nada disso e sem certificações, a seção e o item do menu somem.

**Categoria de habilidades** (cada item de `habilidades.categorias`)

| Campo   | Obrigatório | O que é                                                                                                                               |
| ------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `id`    | sim         | o id, com letras minúsculas sem acento, números e hífen, como `'banco-de-dados'`                                                      |
| `nome`  | sim         | o nome da categoria, nos dois idiomas                                                                                                 |
| `icone` | não         | um destes: `'chaves'`, `'blocos'`, `'banco'`, `'engrenagem'`, `'lupa'`, `'quadro'`, `'idiomas'`, `'grafo'`; o site ainda não o mostra |
| `rede`  | não         | `true` para dizer que os itens são ligados em rede; só uma categoria pode ter                                                         |

```ts
habilidades: {
  categorias: [
    { id: 'back-end', nome: { pt: 'Back-end', en: 'Back-end' }, icone: 'engrenagem' },
    { id: 'ia', nome: { pt: 'IA aplicada', en: 'Applied AI' }, icone: 'grafo', rede: true },
  ],
},
```

**Ecossistema** (`ecossistema`, em `site.ts`)

É o caminho de um pagamento pelos seus projetos: cada parada é um projeto, com uma frase que diz o que ele faz com o pagamento.

| Campo               | Obrigatório | O que é                                                                                                    |
| ------------------- | ----------- | ---------------------------------------------------------------------------------------------------------- |
| `ligacao`           | sim         | `'planejada'` enquanto os projetos não conversam de verdade, para o site dizer isso; `'pronta'`, só depois |
| `paradas`           | sim         | a lista das paradas, na ordem em que aparecem                                                              |
| `paradas[].projeto` | sim         | o nome do arquivo do projeto, sem o `.ts`; o título e a ilustração vêm dele                                |
| `paradas[].frase`   | sim         | o que o projeto faz com o pagamento, nos dois idiomas                                                      |
| `paradas[].metodo`  | não         | `true` para o projeto do método com IA, que fica fora do caminho do pagamento; só uma parada pode ter      |

```ts
ecossistema: {
  ligacao: 'planejada',
  paradas: [
    {
      projeto: 'projeto-de-exemplo',
      frase: { pt: 'recebe o pagamento.', en: 'receives the payment.' },
    },
    {
      projeto: 'outro-projeto-de-exemplo',
      frase: { pt: 'confere o pagamento.', en: 'checks the payment.' },
    },
    {
      projeto: 'projeto-do-metodo',
      frase: { pt: 'mostra como tudo foi feito.', en: 'shows how it was all made.' },
      metodo: true,
    },
  ],
},
```

- **Se copiar o exemplo**, troque cada `projeto` pelo nome de um arquivo seu: `projeto-do-metodo` não existe em `conteudo/projetos/`.
- **Para a seção aparecer**, o caminho precisa de pelo menos dois projetos. O do método não conta. Com menos, a seção some, e o build passa.
- **O mapa tem lugar para dois ou três projetos** no caminho, mais o do método. Com quatro ou mais, a seção mostra só a lista das frases, inteira, sem o mapa e sem o movimento.
- **Para tirar a seção**, apague o `ecossistema` inteiro.
- **Antes de apagar ou renomear um projeto**, veja se ele é uma parada: o build falha enquanto o nome antigo estiver na lista.

**Quem constrói** (`quemConstroi`, em `site.ts`)

| Campo               | Obrigatório | O que é                                                                                                                             |
| ------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `mensagem`          | sim         | a mensagem sobre como você trabalha com IA, nos dois idiomas                                                                        |
| `destaque`          | não         | o trecho da mensagem que ganha destaque: copie-o igual, com as mesmas maiúsculas, nos dois idiomas; ele precisa aparecer uma vez só |
| `quemDecide`        | sim         | a frase que diz quem decide, nos dois idiomas                                                                                       |
| `bots`              | sim         | os quatro bots, sempre estes: `lead`, `designer`, `builder` e `revisao`                                                             |
| `bots.<bot>.nome`   | sim         | o nome que aparece, nos dois idiomas (pode ser igual nos dois)                                                                      |
| `bots.<bot>.funcao` | sim         | o que ele faz, nos dois idiomas                                                                                                     |

```ts
quemConstroi: {
  mensagem: { pt: 'Trabalho com IA todos os dias.', en: 'I work with AI every day.' },
  destaque: { pt: 'com IA', en: 'with AI' },
  quemDecide: { pt: 'Quem decide sou eu.', en: 'I make the decisions.' },
  bots: {
    lead: { nome: { pt: 'Lead', en: 'Lead' }, funcao: { pt: 'planeja', en: 'plans' } },
    designer: { nome: { pt: 'Designer', en: 'Designer' }, funcao: { pt: 'desenha', en: 'designs' } },
    builder: { nome: { pt: 'Builder', en: 'Builder' }, funcao: { pt: 'constrói', en: 'builds' } },
    revisao: { nome: { pt: 'Revisão', en: 'Review' }, funcao: { pt: 'confere', en: 'checks' } },
  },
},
```

**Projeto** (`projetos/`)

O mínimo é o título, o resumo e o estado. O resto pode faltar: o que falta some da página, sem rótulo vazio.

| Campo                         | Obrigatório | O que é                                                                                                                   |
| ----------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------- |
| `titulo`                      | sim         | o nome do projeto, nos dois idiomas                                                                                       |
| `resumo`                      | sim         | o que o projeto faz, numa frase com até 90 caracteres em cada idioma                                                      |
| `estado`                      | sim         | `'em-inicio'`, `'em-construcao'`, `'concluido'` ou `'arquivado'`                                                          |
| `ilustracao`                  | não         | o desenho do projeto: `'cartao'`, `'cubos'`, `'moedas'` ou `'esferas'`; sem ele, fica só um disco de cor                  |
| `tecnologias`                 | não         | a lista das tecnologias que ele usa de fato, com pelo menos uma                                                           |
| `tecnologiasPlanejadas`       | não         | a lista das que ainda não estão no projeto, com pelo menos uma; vêm depois das usadas, cada uma com a palavra "planejada" |
| `inicio`                      | não         | o mês em que começou, como `'2025-03'`                                                                                    |
| `fim`                         | não         | o mês em que terminou                                                                                                     |
| `destaque`                    | não         | `true` para aparecer entre os destaques                                                                                   |
| `financas`                    | não         | `true` para o projeto de finanças                                                                                         |
| `repositorio`, `demonstracao` | não         | links (veja "Os links")                                                                                                   |
| `cliente`                     | não         | o cliente, com a autorização (veja "Nome de cliente"); ainda não é mostrado                                               |

```ts
import type { ArquivoDeProjeto } from '../../src/conteudo/esquemas';

export default {
  titulo: { pt: 'Projeto de exemplo', en: 'Sample project' },
  resumo: { pt: 'O que o projeto faz, numa frase.', en: 'What the project does, in a sentence.' },
  estado: 'concluido',
  ilustracao: 'cartao',
  tecnologias: ['Java', 'Spring Boot'],
  tecnologiasPlanejadas: ['Docker'],
  inicio: '2025-03',
  fim: '2025-06',
  destaque: true,
  financas: true,
  repositorio: 'https://exemplo.test/codigo',
  demonstracao: 'https://exemplo.test/demo',
  cliente: {
    nome: 'Nome do cliente',
    autorizacao: { data: '2026-01-15', forma: 'por e-mail' },
  },
} satisfies ArquivoDeProjeto;
```

Como o projeto aparece:

- **O nome** é grande, e o resumo, o estado, as tecnologias e os links ficam embaixo dele. Um projeto fica aberto por vez, a começar pelo primeiro da página; sem JavaScript, todos ficam abertos.
- **O `cliente`** ainda não é mostrado na página.
- **Sem `repositorio`**, o projeto diz "Código em breve". Sem `demonstracao`, só o link dela some.
- **A frase embaixo do título "Projetos"** conta os projetos com `financas: true`, e cita o método quando uma parada do Ecossistema tem `metodo: true`: "Três projetos que formam um sistema financeiro, e o método com que eu construo." Sem nenhum projeto de finanças, ela some.

**Experiência** (`experiencias/`)

| Campo           | Obrigatório | O que é                                                                                                                    |
| --------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `papel`         | sim         | o papel, nos dois idiomas                                                                                                  |
| `area`          | sim         | `'desenvolvimento'` ou `'suporte'`                                                                                         |
| `itens`         | sim         | o que você faz ou fez: de 1 a 4 frases, com até 90 caracteres em cada idioma                                               |
| `vinculo`       | não         | `'freelance'` ou `'clt'`                                                                                                   |
| `inicio`, `fim` | não         | meses no formato `'2024-01'`; com `inicio` e sem `fim`, o mês é publicado: "desde março de 2026"                           |
| `atual`         | não         | `true` para o trabalho atual quando você não quer publicar o mês: aparece só "atual"; não vai junto com `inicio` nem `fim` |
| `empresa`       | não         | a empresa ou o cliente, com a autorização                                                                                  |

```ts
import type { ArquivoDeExperiencia } from '../../src/conteudo/esquemas';

export default {
  papel: { pt: 'Papel de exemplo', en: 'Sample role' },
  area: 'desenvolvimento',
  itens: [
    { pt: 'O que eu faço, numa frase.', en: 'What I do, in one sentence.' },
    { pt: 'Outra coisa que eu faço.', en: 'Another thing I do.' },
  ],
  vinculo: 'freelance',
  inicio: '2024-01',
  fim: '2025-06',
  empresa: {
    nome: 'Nome da empresa',
    autorizacao: { data: '2026-01-15', forma: 'por contrato' },
  },
} satisfies ArquivoDeExperiencia;
```

Para o trabalho atual sem a data, troque o `inicio` e o `fim` por `atual: true`.

**Habilidade** (`habilidades/`)

| Campo       | Obrigatório | O que é                                  |
| ----------- | ----------- | ---------------------------------------- |
| `nome`      | sim         | o nome, como `'Spring Boot'`             |
| `categoria` | sim         | o id de uma categoria de `site.ts`       |
| `ordem`     | sim         | a posição na categoria: `1` vem primeiro |

```ts
import type { ArquivoDeHabilidade } from '../../src/conteudo/esquemas';

export default {
  nome: 'Spring Boot',
  categoria: 'back-end',
  ordem: 1,
} satisfies ArquivoDeHabilidade;
```

**Certificação** (`certificacoes/`)

Só entra curso concluído.

| Campo            | Obrigatório | O que é                                                                         |
| ---------------- | ----------- | ------------------------------------------------------------------------------- |
| `nome`           | sim         | o nome, nos dois idiomas; serve para você se achar, e não aparece na página     |
| `grupos`         | sim         | os temas em grupos, com pelo menos um grupo                                     |
| `grupos[].nome`  | sim         | o nome do grupo, nos dois idiomas                                               |
| `grupos[].temas` | sim         | os temas do grupo, nos dois idiomas, com pelo menos um                          |
| `emissor`        | sim         | quem emitiu                                                                     |
| `horas`          | não         | as horas, um número inteiro                                                     |
| `concluidaEm`    | não         | o mês da conclusão, como `'2024-11'`; não aparece na página                     |
| `link`           | não         | o link do certificado, sem `?` nem `#` (veja "Os links"); não aparece na página |

```ts
import type { ArquivoDeCertificacao } from '../../src/conteudo/esquemas';

export default {
  nome: { pt: 'Curso de exemplo', en: 'Sample course' },
  emissor: 'Escola de Exemplo',
  horas: 40,
  grupos: [
    {
      nome: { pt: 'Qualidade', en: 'Quality' },
      temas: [
        { pt: 'Testes automatizados', en: 'Automated testing' },
        { pt: 'Revisão de código', en: 'Code review' },
      ],
    },
    {
      nome: { pt: 'Back-end', en: 'Back-end' },
      temas: [{ pt: 'APIs REST', en: 'REST APIs' }],
    },
  ],
  concluidaEm: '2024-11',
  link: 'https://exemplo.test/certificado',
} satisfies ArquivoDeCertificacao;
```

Como as certificações aparecem:

- **Por emissor**, com a soma das `horas` e uma lista de temas para cada grupo. O curso sem `horas` não entra na soma; sem nenhuma, aparece só o emissor.
- **Se você tem só o total por emissor**, faça um arquivo só para ele, com o total em `horas` e todos os grupos.
- **Dois grupos com o mesmo nome** no mesmo emissor viram um só, mesmo em cursos diferentes. O tema repetido no grupo aparece uma vez; em grupos diferentes, aparece em cada um. Isso vale em cada idioma: para juntar nos dois, escreva o nome igual em `pt` e em `en`. A ordem está em "A ordem na página".

O que não aparece na página continua público no repositório, também no histórico e nos rascunhos com `exemplo: true`. Se não quiser publicar, deixe `link` e `concluidaEm` de fora. Antes de pôr o link, abra-o sem estar com a conta aberta e veja o que ele mostra: a página do emissor pode trazer mais do que você quer.

## O que faz o build falhar

- Um campo obrigatório que falta, ou um texto vazio.
- Um texto comprido demais: o `prompt` do topo com mais de 40 caracteres, a frase do topo, o `resumo` do projeto ou um item da experiência com mais de 90 caracteres num dos idiomas, ou o sobre mim com mais de 400, somando os parágrafos.
- Mais de 3 parágrafos no sobre mim, uma linha em branco dentro de um deles (faça de cada parágrafo um item da lista) ou mais de 4 itens numa experiência.
- Um `estado`, uma `ilustracao` ou uma `ligacao` fora da lista.
- Uma experiência com `atual: true` e também `inicio` ou `fim`.
- Uma parada do Ecossistema com um projeto que não existe, ou repetido, ou `metodo: true` em mais de uma.
- Um bot a menos ou a mais em Quem constrói, ou um `destaque` que não está na mensagem ou aparece nela mais de uma vez.
- A mesma tecnologia duas vezes no topo ou no mesmo projeto, ou ao mesmo tempo usada e planejada.
- Um texto sem `pt` ou sem `en`.
- Uma lista vazia, menos a `sobreMim.softSkills` e a `habilidades.categorias`. Se o campo é opcional e você não tem o que pôr, apague a linha.
- Uma marca com `false` em `exemplo`, `atual`, `metodo` ou `rede`: apague a linha.
- Um campo que não existe, como `titlo` no lugar de `titulo`.
- Um link que não começa com `https://`, com um `@` antes do nome do site ou com rastreamento (veja "Os links").
- Um campo que o prêmio não tem, como o nome do time, uma certificação sem nenhum grupo ou um grupo sem nenhum tema.
- Uma data fora do formato `AAAA-MM`, ou um `fim` antes do `inicio`.
- Um e-mail malformado, ou nenhum e-mail.
- Uma habilidade com uma `categoria` que não existe em `site.ts`, ou duas categorias com o mesmo id.
- Um id de categoria com maiúscula, espaço ou outro sinal que não seja hífen.
- Um `icone` fora da lista ou `rede: true` em mais de uma categoria.
- A mesma habilidade duas vezes na mesma categoria, mesmo com outras maiúsculas (`Java` e `JAVA`), ou a mesma `ordem` duas vezes na mesma categoria.
- Um `cliente` ou uma `empresa` sem a `autorizacao`, ou com a data fora do formato `AAAA-MM-DD`.
- Um arquivo fora das pastas acima, ou com um nome que não serve de id.
- **Na produção:** qualquer arquivo com `exemplo: true`.

## Conteúdo de exemplo

O que está hoje em `conteudo/` é inventado. Cada arquivo traz `exemplo: true`, e o build de produção recusa o conteúdo enquanto sobrar uma dessas linhas. O conteúdo real entra na T18.

O editor também ajuda: cada arquivo termina com `satisfies` e o tipo dele, e o VS Code sublinha o erro antes do build.

## Para quem mexe no código

- Os esquemas ficam em `src/conteudo/esquemas.ts`, a validação em `src/conteudo/validar.ts`, a leitura da pasta em `src/conteudo/ler.ts`, e a regra que mostra ou esconde o Ecossistema em `src/conteudo/ecossistema.ts`.
- Os arquivos de conteúdo são código: o build os executa ao importar. Não cole neles código de fora; escreva só o objeto do item.
- O build lê a pasta da variável `CONTEUDO`, que por padrão é `conteudo`. Ela só aceita uma pasta dentro do repositório. Os builds "com as fixtures" do CI usam `CONTEUDO=tests/fixtures/conteudo`, um conteúdo falso e limpo, sem `exemplo: true`. Na produção com o endereço real, fora do domínio reservado `.test` que só o CI usa, o build só aceita a `CONTEUDO` vazia ou `conteudo`, com ou sem a barra no fim. Com outro valor, ele para e pede para apagar a variável do build da produção ou deixá-la vazia.
