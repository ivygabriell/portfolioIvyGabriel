# Conferir os tokens entre o registro e o FigCraft

`processo/telas/tokens.json` é a origem dos tokens, no formato do Tokens Studio, e nunca é regravado a partir do FigCraft. No arquivo do desenho, eles são variáveis da coleção `Tokens`, no grupo `Tokens/` e com o nome do token (`Tokens/cor.sinal.500`).

Confira as duas fontes (issue #95) sempre que mexer em tokens e antes do registro. O export lê o documento aberto, com as mudanças ainda não salvas: confira depois do `save_file` do passo em que você já salva o desenho, ou diga no PR que não havia mudança pendente.

1. Peça `agent_folders` e use a `write_folder` que ele devolve como `<pasta de agentes>` em todos os passos, escrita por extenso (hoje é `~/Documents/ArtCraft/Agents/FigCraft`, a mesma pasta do arquivo do desenho). Apague os arquivos da conferência anterior (`rm -f "<pasta de agentes>/tokens.dtcg.json" "<pasta de agentes>/tokens.variaveis.json"`), para nunca conferir um arquivo velho.
2. Exporte os tokens com `run_command` `variable.export`, com o `document` igual ao caminho completo do arquivo do desenho da linha `Telas:`, escrito por extenso (com o nome sozinho o comando recusa, e sem `document` vale o arquivo em primeiro plano, que pode ser outro), e os `params` `{"format":"dtcg","collections":["Tokens"],"path":"<pasta de agentes>/tokens.dtcg.json"}`. O resultado precisa vir só com o `path`, sem `warnings`. Se vier algum aviso, cole-o no PR e trate a conferência como saída 2: o export dtcg deixa de fora, sem nada no arquivo, a variável cujo nome repete a chave de outra (por exemplo, `Tokens/cor.papel.50` e `Tokens/cor_papel_50`).
3. Exporte a lista das variáveis com `variable.export`, no mesmo `document`, com os `params` `{"format":"json","collections":["Tokens"],"path":"<pasta de agentes>/tokens.variaveis.json"}`. Aqui também o resultado precisa vir só com o `path`, sem `warnings`; se vier algum aviso, cole-o no PR e trate a conferência como saída 2. Esse formato guarda cada variável pelo id, sem a perda por nome repetido, e o script conta nele as variáveis da coleção `Tokens`: é a segunda defesa contra uma variável deixada de fora.
4. Rode `node processo/scripts/conferir-tokens.mjs --origem processo/telas/tokens.json --export "<pasta de agentes>/tokens.dtcg.json" --lista "<pasta de agentes>/tokens.variaveis.json"` e cole a saída no PR dentro de um bloco de código (a pasta pessoal sai como `~`). Os três argumentos são obrigatórios, cada um uma vez.
5. Leia o resultado.
   - Saída 0: bate.
   - Saída 1: o desenho diverge. Há uma linha `falta`, `sobra` ou `diverge` por token, com o nome, o valor de cada lado e o apelido resolvido ou `(não resolvido)`.
   - Saída 2: leia a primeira linha do erro; quem precisa mudar é o script ou a entrada, não o desenho. Um valor que o script não sabe ler (por exemplo, uma cor em Display P3 sem `hex`) também sai com 2, nunca com 1.

## Como ler o export

- A normalização: no export, os pontos do nome viram `_` (`cor.papel.50` é `cor_papel_50`), e o conjunto do `tokens.json` (`primitivos`, `semantico/claro`) não entra no nome. O `$type` de um grupo do `tokens.json` vale para os tokens dele que não têm o próprio. As cores vêm como objeto e valem pelo `hex`, sem diferença de maiúsculas; a transparência (`alpha` de 0 a 1) entra no hex como o par final. Medidas e pesos vêm como `{unit:"px", value}`, ou como `number`, e valem pelo número; outra unidade diverge. As fontes vêm como texto, com o tipo `string` em `$extensions`. Os apelidos vêm como `{Tokens.Tokens.cor_x_y}` e valem pelo token para onde apontam; um apelido trocado por um valor solto diverge, mesmo com o mesmo valor, e um apelido que não se resolve no próprio lado também diverge.
- Limites conhecidos:
  - o export não guarda o tipo dos números, então um `fontWeights` e um `spacing` com o mesmo número batem. Confira o grupo pelo nome do token;
  - o export não distingue um apelido de texto de um texto literal com chaves (`"{fonte.nome}"`): os dois são lidos como apelido;
  - o export lê o documento aberto, com as mudanças não salvas (veja o começo deste passo).
- O conjunto `movimento` só existe no `tokens.json` e é exceção declarada, fora da conferência. O resultado esperado é 0 divergências. O teste do script usa fixtures congeladas em `tests/fixtures/` (`tokens-figcraft.dtcg.json`, `tokens-figcraft.variaveis.json` e `tokens-origem.json`); elas não precisam acompanhar cada mudança de token.
