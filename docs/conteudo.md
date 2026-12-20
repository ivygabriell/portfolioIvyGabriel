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
3. Apague a linha `exemplo: true`, se ela existir.
4. Rode `AMBIENTE=previa npm run build`. Se algo estiver errado, a mensagem diz o arquivo e o campo:

   ```
   Build: o conteúdo tem problemas:
   conteudo/projetos/meu-projeto.ts: titulo.en: obrigatório, e está faltando
   ```

## Passo a passo: mudar uma habilidade de categoria

1. Abra o arquivo da habilidade, por exemplo `conteudo/habilidades/java.ts`.
2. Troque `categoria` pelo id de outra categoria. As categorias ficam em `conteudo/site.ts`, em `habilidades.categorias`.
3. Para criar uma categoria, acrescente `{ id: 'banco-de-dados', nome: { pt: 'Banco de dados', en: 'Databases' } }` nessa lista.
4. Rode `AMBIENTE=previa npm run build`.

## Os campos

Os campos com "não" na coluna "Obrigatório" podem ficar de fora.

**`site.ts`**

| Campo                                          | Obrigatório | O que é                                             |
| ---------------------------------------------- | ----------- | --------------------------------------------------- |
| `topo.nome`                                    | sim         | seu nome                                            |
| `topo.titulo`, `topo.nivel`, `topo.modalidade` | sim         | título, nível e modalidade, nos dois idiomas        |
| `topo.frase`                                   | sim         | a frase curta do topo                               |
| `topo.foco`                                    | sim         | o foco em sistemas financeiros                      |
| `sobreMim.texto`                               | sim         | o texto do "sobre mim"                              |
| `sobreMim.softSkills`                          | sim         | a lista, que pode ficar vazia: `[]`                 |
| `contato.email`                                | sim         | o e-mail profissional; sem ele o site não vai ao ar |
| `contato.linkedin`, `contato.github`           | não         | links que começam com `https://`                    |
| `habilidades.categorias`                       | sim         | as categorias, cada uma com `id` e `nome`           |

**Projeto** (`projetos/`)

| Campo                                                     | Obrigatório | O que é                                                         |
| --------------------------------------------------------- | ----------- | --------------------------------------------------------------- |
| `titulo`, `problema`, `oQueFiz`, `decisao`, `aprendizado` | sim         | os textos do projeto                                            |
| `tecnologias`                                             | sim         | a lista das tecnologias que ele usa de fato, com pelo menos uma |
| `estado`                                                  | sim         | `'em-construcao'`, `'concluido'` ou `'arquivado'`               |
| `inicio`                                                  | sim         | o mês em que começou, como `'2025-03'`                          |
| `fim`                                                     | não         | o mês em que terminou                                           |
| `destaque`                                                | não         | `true` para aparecer entre os destaques                         |
| `repositorio`, `demonstracao`                             | não         | links que começam com `https://`                                |
| `feitoComIa`                                              | não         | a linha que diz o que a IA gerou                                |

**Experiência** (`experiencias/`)

| Campo                | Obrigatório | O que é                                                  |
| -------------------- | ----------- | -------------------------------------------------------- |
| `papel`, `descricao` | sim         | o papel e o que você fez, nos dois idiomas               |
| `area`               | sim         | `'desenvolvimento'` ou `'suporte'`                       |
| `vinculo`            | não         | `'freelance'` ou `'clt'`                                 |
| `inicio`, `fim`      | não         | meses no formato `'2024-01'`; sem `fim`, aparece "atual" |

**Habilidade** (`habilidades/`)

| Campo       | Obrigatório | O que é                            |
| ----------- | ----------- | ---------------------------------- |
| `nome`      | sim         | o nome, como `'Spring Boot'`       |
| `categoria` | sim         | o id de uma categoria de `site.ts` |

**Certificação** (`certificacoes/`)

| Campo           | Obrigatório | O que é                                         |
| --------------- | ----------- | ----------------------------------------------- |
| `nome`, `temas` | sim         | o nome e os temas, nos dois idiomas             |
| `emissor`       | sim         | quem emitiu                                     |
| `horas`         | sim         | o total de horas, um número inteiro             |
| `concluidaEm`   | sim         | o mês da conclusão, como `'2024-11'`            |
| `link`          | não         | o link do certificado, começando com `https://` |

## O que faz o build falhar

- Um campo obrigatório que falta, ou um texto vazio.
- Um texto sem `pt` ou sem `en`.
- Um campo que não existe, como `titlo` no lugar de `titulo`.
- Um link que não começa com `https://`.
- Uma data fora do formato `AAAA-MM`, ou um `fim` antes do `inicio`.
- Um e-mail malformado, ou nenhum e-mail.
- Uma habilidade com uma `categoria` que não existe em `site.ts`, ou duas categorias com o mesmo id.
- Um arquivo fora das pastas acima, ou com um nome que não serve de id.
- **Na produção:** qualquer arquivo com `exemplo: true`.

## Conteúdo de exemplo

O que está hoje em `conteudo/` é inventado. Cada arquivo traz `exemplo: true`, e o build de produção recusa o conteúdo enquanto sobrar uma dessas linhas. O conteúdo real entra na T18.

O editor também ajuda: cada arquivo termina com `satisfies` e o tipo dele, e o VS Code sublinha o erro antes do build.

## Para quem mexe no código

- Os esquemas ficam em `src/conteudo/esquemas.ts`, a validação em `src/conteudo/validar.ts`, e a leitura da pasta em `src/conteudo/ler.ts`.
- Os arquivos de conteúdo são código: o build os executa ao importar. Não cole neles código de fora; escreva só o objeto do item.
- O build lê a pasta da variável `CONTEUDO`, que por padrão é `conteudo`. Ela só aceita uma pasta dentro do repositório. Os builds "com as fixtures" do CI usam `CONTEUDO=tests/fixtures/conteudo`, um conteúdo falso e limpo, sem `exemplo: true`.
