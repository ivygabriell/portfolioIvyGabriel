# Como editar o conteúdo do site

Todo o texto do site fica na pasta `conteudo/`. Para mudar o site, você mexe só nessa pasta. Nenhum componente precisa mudar (R-04).

> Hoje o build já confere o conteúdo, mas as páginas ainda são as de prova. As seções passam a mostrar o conteúdo a partir da T08.

## Onde fica cada coisa

```
conteudo/
  site.ts          topo, sobre mim, contato e as categorias de habilidades
  projetos/        um arquivo por projeto
  experiencias/    um arquivo por experiência
  habilidades/     um arquivo por habilidade
  certificacoes/   um arquivo por certificação
```

- **O nome do arquivo é o id do item.** Use só letras minúsculas, números e hífen: `loja-virtual.ts`, e não `Loja Virtual.ts`.
- **Acrescentar** um item é criar um arquivo na pasta dele. **Remover** é apagar o arquivo.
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

## Passo a passo: mudar uma habilidade de categoria

1. Abra o arquivo da habilidade, por exemplo `conteudo/habilidades/java.ts`.
2. Troque `categoria` pelo id de outra categoria. As categorias ficam em `conteudo/site.ts`, em `habilidades.categorias`.
3. Troque `ordem` pela posição do item na categoria nova (veja "A ordem na página", abaixo).
4. Para criar uma categoria, acrescente `{ id: 'banco-de-dados', nome: { pt: 'Banco de dados', en: 'Databases' }, icone: 'banco' }` nessa lista. O id usa só letras minúsculas sem acento, números e hífen. O `icone` é opcional (veja "Categoria de habilidades", abaixo).
5. Para a categoria virar o módulo escuro, com os itens ligados em rede, acrescente `rede: true` nela. Só uma categoria pode ter a rede.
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
- **Sem um deles**, o botão some só naquele idioma, nos três lugares, e Contato vira o botão principal do topo. Sem os dois, ou sem a pasta, o site vai ao ar sem o botão.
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

Quando alguém cola o endereço do site no LinkedIn ou no WhatsApp, aparece uma imagem com o seu nome, o título, a linha do nicho e o domínio. São dois arquivos, um por idioma, desenhados por um comando:

```
public/midia/
  previa-pt.png
  previa-en.png
```

**Rode o comando depois de mudar o nome, o título, o nível ou o foco do topo**, em `conteudo/site.ts`:

```
npm run imagem-de-previa
```

- **Precisa do navegador dos testes.** Se for a primeira vez na máquina, rode antes `npm run navegadores`.
- **Envie as duas imagens** no mesmo commit do texto. Se você esquecer, um teste falha e diz qual comando rodar, e a produção não publica a imagem velha.
- **Não troque o arquivo à mão.** O que está escrito na imagem fica guardado também dentro do arquivo, e o build recusa um PNG sem esse texto, danificado ou com outra informação guardada, como data ou lugar.
- **Um texto comprido demais** para o desenho faz o comando falhar, dizendo qual é.
- **Mantenha os dois arquivos.** Se faltar um, o teste falha. O build ainda funciona: a prévia daquele idioma sai só com o título e a descrição, sem imagem quebrada.

O título e a descrição da prévia, os mesmos que aparecem nos buscadores, saem do topo sozinhos: não há nada para escrever.

## A ordem na página

Nas habilidades e nos projetos, a ordem não depende do nome dos arquivos. Nas certificações, depende.

- **Habilidades:** as categorias aparecem na ordem da lista `habilidades.categorias`, em `site.ts`. Dentro de cada categoria, os itens seguem o campo `ordem`: `1` vem primeiro. Dois itens da mesma categoria não podem ter a mesma `ordem`. Para pôr um item no meio, você pode pular números (`10`, `20`, `30`) e usar `15` depois.
- **Projetos:** os destaques (`destaque: true`) vêm primeiro e, entre eles, os de finanças (com o campo `financas`). Fora dos destaques, `financas` não muda a ordem. Depois, do mais recente ao mais antigo, pelo `fim`: o projeto sem `fim` conta como em andamento, qualquer que seja o `estado`, e vem antes dos terminados. Por isso, ponha o `fim` em todo projeto `concluido` ou `arquivado`. O projeto sem `inicio` vem depois dos que têm. Com o mesmo `fim`, vem primeiro o `inicio` mais novo. Com as mesmas datas, vale a ordem alfabética do título em português, a mesma nas duas páginas. As mesmas regras valem entre os destaques.
- **Certificações:** os emissores e os temas seguem os arquivos, em ordem alfabética do nome, e a lista `temas` de cada um. Renomear um arquivo pode mudar a ordem na página.

## Nome de cliente ou de empresa

O nome de um cliente ou de uma empresa só entra no site com a autorização registrada: o dia e a forma em que a pessoa permitiu. Sem ela, o build falha.

```ts
cliente: {
  nome: 'Nome do cliente',
  autorizacao: { data: '2026-01-15', forma: 'por e-mail' },
},
```

No projeto, o campo é `cliente`; na experiência, `empresa`. O build só confere esses campos: não escreva o nome do cliente no título nem nos outros textos.

A `forma` diz só o canal, como `'por e-mail'` ou `'por contrato'`. Não escreva quem autorizou nem o contato dessa pessoa: o repositório é público e o histórico não se apaga. A prova da autorização, como o e-mail, fica guardada fora do repositório. A autorização não aparece no site: as páginas recebem só o `nome`.

## Os links

Todo link começa com `https://`. Quando você copia um endereço, as redes põem nele parâmetros de rastreamento, e um deles pode dizer quem o copiou. Por isso o build confere:

- **LinkedIn, GitHub, repositório, certificado e prêmio** não levam `?` nem `#`: apague do sinal em diante. Também não levam `utm_` em nenhuma parte. Se o certificado só abre com o `?`, deixe o `link` de fora.
- **A demonstração** pode levar `?` e `#`, porque às vezes o endereço precisa deles, mas não estes parâmetros de rastreamento: `fbclid`, `gclid`, `igshid`, `si`, `trk`, `rcm` e todos os que começam com `utm_`. Apague só o parâmetro e o valor dele.
- **Nenhum link** leva um `@` antes do nome do site, como `https://site@outro`: quem lê vê um site, e o navegador abre outro. O `@` depois do nome do site, como em `https://site/@pessoa`, pode.

Depois de apagar, abra o endereço para ver se ele ainda funciona. Use o endereço final, e não um link encurtado, que pode pôr o rastreamento de volta. O build conhece só os parâmetros desta lista: se vir outro parecido na demonstração, apague também.

## Os campos

Os campos com "não" na coluna "Obrigatório" podem ficar de fora.

**`site.ts`**

| Campo                                          | Obrigatório | O que é                                             |
| ---------------------------------------------- | ----------- | --------------------------------------------------- |
| `topo.nome`                                    | sim         | seu nome                                            |
| `topo.titulo`, `topo.nivel`, `topo.modalidade` | sim         | título, nível e modalidade, nos dois idiomas        |
| `topo.frase`                                   | sim         | a frase curta do topo                               |
| `topo.foco`                                    | sim         | o foco em sistemas financeiros                      |
| `sobreMim.texto`                               | não         | o texto do "sobre mim", com até 400 caracteres      |
| `sobreMim.softSkills`                          | sim         | a lista, que pode ficar vazia: `[]`                 |
| `sobreMim.premio`                              | não         | o prêmio (veja a tabela abaixo)                     |
| `contato.email`                                | sim         | o e-mail profissional; sem ele o site não vai ao ar |
| `contato.linkedin`, `contato.github`           | não         | links sem `?` nem `#` (veja "Os links")             |
| `habilidades.categorias`                       | sim         | as categorias (veja a tabela abaixo)                |

**Prêmio** (`sobreMim.premio`)

| Campo       | Obrigatório | O que é                                                                                                                    |
| ----------- | ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `colocacao` | sim         | um número: `2` vira "2º lugar" em português e "2nd place" em inglês                                                        |
| `evento`    | sim         | o evento, nos dois idiomas, com a preposição, porque continua o título: `'no Evento de Exemplo'` e `'at the Sample Event'` |
| `duracao`   | sim         | quanto durou, nos dois idiomas, como `'24 horas'`                                                                          |
| `frase`     | sim         | o que foi feito, numa frase, nos dois idiomas; vem depois da duração e dos dois-pontos                                     |
| `valor`     | sim         | o texto da etiqueta, nos dois idiomas, como `'Prêmio de exemplo'`                                                          |
| `link`      | não         | a sua publicação sobre o prêmio, começando com `https://` e sem nada do `?` ou do `#` em diante                            |

- O nome do time não tem campo, porque a página não o mostra (R-19). Não o escreva nos outros textos nem nos comentários do arquivo, que também são públicos.
- Abra a publicação antes e confira se ela não expõe colegas que não autorizaram.

Como o sobre mim aparece: o que falta some, sem buraco. Sem `softSkills`, o crachá fica com o texto; sem `texto`, com a lista; sem os dois, o crachá some. Sem `premio`, a medalha some; sem `link`, só o link. Sem nada disso e sem certificações, a seção e o item do menu somem.

**Categoria de habilidades** (cada item de `habilidades.categorias`)

| Campo   | Obrigatório | O que é                                                                                                                              |
| ------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `id`    | sim         | o id, com letras minúsculas sem acento, números e hífen, como `'banco-de-dados'`                                                     |
| `nome`  | sim         | o nome da categoria, nos dois idiomas                                                                                                |
| `icone` | não         | um destes: `'chaves'`, `'blocos'`, `'banco'`, `'engrenagem'`, `'lupa'`, `'quadro'`, `'idiomas'`, `'grafo'`; sem ele, um ícone neutro |
| `rede`  | não         | `true` para o módulo escuro, com os itens ligados em rede; só uma categoria pode ter                                                 |

**Projeto** (`projetos/`)

O mínimo é o título, o estado e pelo menos um entre `problema` e `oQueFiz`. O resto pode faltar: o que falta some da página, sem rótulo vazio.

| Campo                         | Obrigatório | O que é                                                                                                         |
| ----------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------- |
| `titulo`                      | sim         | o nome do projeto, nos dois idiomas                                                                             |
| `estado`                      | sim         | `'em-construcao'`, `'concluido'` ou `'arquivado'`                                                               |
| `problema`, `oQueFiz`         | um dos dois | o problema que o projeto resolve e o que você fez, nos dois idiomas                                             |
| `decisao`, `aprendizado`      | não         | uma decisão técnica e o que você aprendeu, nos dois idiomas                                                     |
| `tecnologias`                 | não         | a lista das tecnologias que ele usa de fato, com pelo menos uma                                                 |
| `tecnologiasPlanejadas`       | não         | a lista das que ainda não estão no projeto; aparecem com contorno tracejado e a palavra "planejada"             |
| `inicio`                      | não         | o mês em que começou, como `'2025-03'`                                                                          |
| `fim`                         | não         | o mês em que terminou                                                                                           |
| `destaque`                    | não         | `true` para aparecer entre os destaques                                                                         |
| `financas`                    | não         | uma frase, nos dois idiomas, com o problema de finanças que o projeto resolve; marca o projeto como de finanças |
| `repositorio`, `demonstracao` | não         | links (veja "Os links")                                                                                         |
| `feitoComIa`                  | não         | a linha que diz o que a IA gerou                                                                                |
| `cliente`                     | não         | o cliente, com a autorização (veja "Nome de cliente")                                                           |

Como o projeto aparece:

- **O primeiro projeto da página fica aberto**, se tiver `destaque: true`. Os outros aparecem em linhas, com o botão "Detalhes".
- **A linha à vista** é a de `financas`; sem ela, a do `problema`; sem ele, a de `oQueFiz`. Os outros textos ficam em "Detalhes". Sem nenhum outro texto, o botão some.
- **Sem `demonstracao`**, o projeto diz "Sem demonstração online". Sem `repositorio`, só o link do código some.
- **A frase embaixo do título "Projetos"** conta os projetos com `financas`. Com três, ela diz "Três projetos que formam um sistema financeiro: pagamento, risco e banco." Se os três não forem esses, avise antes de publicar: a frase fica em `src/idiomas/`. Sem nenhum projeto de finanças, ela some.

**Experiência** (`experiencias/`)

| Campo                | Obrigatório | O que é                                                  |
| -------------------- | ----------- | -------------------------------------------------------- |
| `papel`, `descricao` | sim         | o papel e o que você fez, nos dois idiomas               |
| `area`               | sim         | `'desenvolvimento'` ou `'suporte'`                       |
| `vinculo`            | não         | `'freelance'` ou `'clt'`                                 |
| `inicio`, `fim`      | não         | meses no formato `'2024-01'`; sem `fim`, aparece "atual" |
| `empresa`            | não         | a empresa ou o cliente, com a autorização                |

**Habilidade** (`habilidades/`)

| Campo       | Obrigatório | O que é                                  |
| ----------- | ----------- | ---------------------------------------- |
| `nome`      | sim         | o nome, como `'Spring Boot'`             |
| `categoria` | sim         | o id de uma categoria de `site.ts`       |
| `ordem`     | sim         | a posição na categoria: `1` vem primeiro |

**Certificação** (`certificacoes/`)

Só entra curso concluído.

| Campo         | Obrigatório | O que é                                                                         |
| ------------- | ----------- | ------------------------------------------------------------------------------- |
| `nome`        | sim         | o nome, nos dois idiomas; serve para você se achar, e não aparece na página     |
| `temas`       | sim         | a lista dos temas, nos dois idiomas, com pelo menos um                          |
| `emissor`     | sim         | quem emitiu                                                                     |
| `horas`       | não         | as horas, um número inteiro                                                     |
| `concluidaEm` | não         | o mês da conclusão, como `'2024-11'`; não aparece na página                     |
| `link`        | não         | o link do certificado, sem `?` nem `#` (veja "Os links"); não aparece na página |

Como as certificações aparecem:

- **Um cartão por emissor**, com a soma das `horas` e os temas de todos os cursos dele. O curso sem `horas` não entra na soma; sem nenhuma, aparece só o emissor.
- **Se você tem só o total por emissor**, faça um arquivo só para ele, com o total em `horas` e todos os temas.
- **Um tema repetido** no mesmo emissor aparece uma vez. A ordem está em "A ordem na página".

O que não aparece na página continua público no repositório, também no histórico e nos rascunhos com `exemplo: true`. Se não quiser publicar, deixe `link` e `concluidaEm` de fora. Antes de pôr o link, abra-o sem estar com a conta aberta e veja o que ele mostra: a página do emissor pode trazer mais do que você quer.

## O que faz o build falhar

- Um campo obrigatório que falta, ou um texto vazio.
- Um projeto sem `problema` e sem `oQueFiz`.
- A mesma tecnologia duas vezes no mesmo projeto, ou ao mesmo tempo usada e planejada.
- Um texto sem `pt` ou sem `en`.
- Um campo que não existe, como `titlo` no lugar de `titulo`.
- Um link que não começa com `https://`, com um `@` antes do nome do site ou com rastreamento (veja "Os links").
- O texto do sobre mim com mais de 400 caracteres num dos idiomas.
- Um campo que o prêmio não tem, como o nome do time, ou uma certificação sem nenhum tema.
- Uma data fora do formato `AAAA-MM`, ou um `fim` antes do `inicio`.
- Um e-mail malformado, ou nenhum e-mail.
- Uma habilidade com uma `categoria` que não existe em `site.ts`, ou duas categorias com o mesmo id.
- Um id de categoria com maiúscula, espaço ou outro sinal que não seja hífen.
- Um `icone` fora da lista, `rede: false` (apague a linha) ou `rede: true` em mais de uma categoria.
- A mesma habilidade duas vezes na mesma categoria, mesmo com outras maiúsculas (`Java` e `JAVA`), ou a mesma `ordem` duas vezes na mesma categoria.
- Um `cliente` ou uma `empresa` sem a `autorizacao`, ou com a data fora do formato `AAAA-MM-DD`.
- Um arquivo fora das pastas acima, ou com um nome que não serve de id.
- **Na produção:** qualquer arquivo com `exemplo: true`.

## Conteúdo de exemplo

O que está hoje em `conteudo/` é inventado. Cada arquivo traz `exemplo: true`, e o build de produção recusa o conteúdo enquanto sobrar uma dessas linhas. O conteúdo real entra na T18.

O editor também ajuda: cada arquivo termina com `satisfies` e o tipo dele, e o VS Code sublinha o erro antes do build.

## Para quem mexe no código

- Os esquemas ficam em `src/conteudo/esquemas.ts`, a validação em `src/conteudo/validar.ts`, e a leitura da pasta em `src/conteudo/ler.ts`.
- Os arquivos de conteúdo são código: o build os executa ao importar. Não cole neles código de fora; escreva só o objeto do item.
- O build lê a pasta da variável `CONTEUDO`, que por padrão é `conteudo`. Ela só aceita uma pasta dentro do repositório. Os builds "com as fixtures" do CI usam `CONTEUDO=tests/fixtures/conteudo`, um conteúdo falso e limpo, sem `exemplo: true`. Na produção com o endereço real, fora do domínio reservado `.test` que só o CI usa, o build só aceita a `CONTEUDO` vazia ou `conteudo`, com ou sem a barra no fim. Com outro valor, ele para e pede para apagar a variável do build da produção ou deixá-la vazia.
