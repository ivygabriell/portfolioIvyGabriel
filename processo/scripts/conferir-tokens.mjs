#!/usr/bin/env node
// Confere os tokens do desenho (issue #95): o processo/telas/tokens.json, que é a origem, contra
// um export do FigCraft no formato dtcg (variable.export com {"format":"dtcg"}). Só lê os
// arquivos; nunca grava nada, e o tokens.json nunca é regravado a partir do export.
//
// Uso: node processo/scripts/conferir-tokens.mjs --origem <tokens.json> --export <export.json>
//        --lista <variaveis.json>
// Saída: 0 quando os dois lados batem, 1 quando há divergência, 2 quando a entrada é algo que o
// script não cobre (quem precisa mudar é o script ou a entrada, não o desenho).
// --lista é a lista das variáveis do mesmo arquivo (variable.export com {"format":"json"}). O
// export dtcg deixa de fora, só com um aviso, a variável cujo nome repete o de outra, e o arquivo
// não guarda o aviso; a lista guarda cada variável pelo id. O script conta as da coleção "Tokens",
// e um export com outro número de tokens sai com 2.
//
// A origem está no formato do Tokens Studio: os tipos fontSizes, spacing, color etc., os
// conjuntos (primitivos, semantico/claro, movimento) e os metadados $themes e $metadata.
// Normalização, para os dois lados virarem a mesma coisa:
// - nomes: no tokens.json, o caminho dentro do conjunto, com "." trocado por "_"; no export, o
//   nome da variável do grupo "Tokens" da coleção "Tokens", como está (cor.papel.50 e
//   cor_papel_50 viram a mesma chave). A saída mostra o nome com ".";
// - cores: o hex em minúsculas ("#FBF7F0" e {hex:"#fbf7f0"} batem); a transparência do export
//   (alpha menor que 1) entra no hex como o par final ("#fbf7f080");
// - medidas e pesos: o número ("16" e {unit:"px", value:16} batem; outra unidade diverge); um
//   token "number" do export também vale pelo número;
// - fontes: o texto (["Bricolage Grotesque"] e "Bricolage Grotesque" com o tipo "string" em
//   $extensions batem);
// - apelidos: o token para onde apontam ({cor.tinta.900} e {Tokens.Tokens.cor_tinta_900} batem),
//   e um apelido trocado por um valor solto diverge, mesmo com o mesmo valor. Depois de 64
//   saltos (um ciclo chega lá), o apelido fica como não resolvido.
// O $type de um grupo dos conjuntos do tokens.json vale para os tokens dele que não têm o
// próprio. Na raiz do tokens.json e no export ele não é herdado: lá todo token traz o seu.
// O conjunto "movimento" só existe no tokens.json e fica fora da conferência (exceção declarada).
// Sai com 2 toda entrada que o script não cobre, inclusive um valor que ele não sabe ler: o
// erro diz qual foi, e o código abaixo é a lista completa.
// Limites conhecidos:
// - o export não guarda o tipo dos números, então um fontWeights e um spacing com o mesmo número
//   batem;
// - o export não distingue um apelido de texto de um texto literal com chaves ("{fonte.nome}");
// - o export lê o documento aberto, com as mudanças ainda não salvas.
import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs';
import { homedir } from 'node:os';
import { parseArgs } from 'node:util';

const USO =
  'Uso: node processo/scripts/conferir-tokens.mjs --origem <tokens.json> --export <export.json> --lista <variaveis.json>, cada um uma vez';
const LIMITE_DE_BYTES = 1024 * 1024;
// Quantos níveis de grupo o tokens.json pode ter, e quantos saltos um apelido pode dar.
const PROFUNDIDADE_MAXIMA = 32;
const SALTOS_MAXIMOS = 64;
const CONJUNTOS_CONFERIDOS = ['primitivos', 'semantico/claro'];
const CONJUNTOS_FORA = ['movimento'];
const EXTENSAO_DO_FIGCRAFT = 'ai.storyteller.figcraft';
const PREFIXO_DO_EXPORT = 'Tokens.Tokens.';
const CHAVES_DE_GRUPO = ['$type', '$description', '$extensions', '$deprecated'];
const CHAVES_DA_RAIZ = ['$themes', '$metadata', ...CHAVES_DE_GRUPO];

class ErroDeEntrada extends Error {}

// Escapa antes de mostrar no terminal os caracteres de controle (C0, DEL, C1), os invisíveis e de
// direção do texto (a classe Unicode Cf, com as tags de U+E0000), as letras de preenchimento que não
// aparecem (U+115F, U+1160, U+3164, U+FFA0), o U+034F, os seletores de variação (a propriedade
// Unicode Variation_Selector: os mongóis, U+FE00 a U+FE0F e U+E0100 a U+E01EF) e os separadores
// de linha: os nomes e os valores vêm de arquivos de fora, e a saída vai colada
// num PR. A crase fica como está: uma cerca de código só fecha numa linha que começa com três
// crases, e toda linha da saída começa com um texto do script.
function escapar(texto) {
  return String(texto).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Cs}\u034f\u115f\u1160\u3164\uffa0\p{Variation_Selector}]/gu, (c) => {
    const ponto = c.codePointAt(0);
    const hex = ponto.toString(16);
    return ponto > 0xffff ? `\\u{${hex}}` : `\\u${hex.padStart(4, '0')}`;
  });
}

const comPontos = (chave) => chave.replaceAll('_', '.');

// O caminho sai com "~" no lugar da pasta pessoal: a saída vai colada num PR público.
function mostrarCaminho(caminho) {
  const pessoal = homedir().replace(/\/+$/, '');
  const dentro = pessoal && (caminho === pessoal || caminho.startsWith(`${pessoal}/`));
  return escapar(dentro ? `~${caminho.slice(pessoal.length)}` : caminho);
}

// Lê o arquivo até 1 MiB e um byte: se encher, o arquivo é grande demais. O limite vale para o que
// de fato foi lido, mesmo que o arquivo cresça depois de aberto.
function lerAteOLimite(fd) {
  const bytes = Buffer.alloc(LIMITE_DE_BYTES + 1);
  let lidos = 0;
  for (;;) {
    const n = readSync(fd, bytes, lidos, bytes.length - lidos, null);
    if (n === 0) return bytes.subarray(0, lidos);
    lidos += n;
    if (lidos > LIMITE_DE_BYTES) return null;
  }
}

// Abre sem seguir link simbólico e sem esperar por um FIFO, confere pelo próprio descritor que é
// um arquivo comum e só então lê, até 1 MiB.
function lerJson(caminho, rotulo) {
  const mostrado = mostrarCaminho(caminho);
  if (!caminho.endsWith('.json')) {
    throw new ErroDeEntrada(`${rotulo}: o caminho precisa terminar em .json (${mostrado}).`);
  }
  let fd;
  try {
    fd = openSync(
      caminho,
      constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0),
    );
  } catch (erro) {
    const motivo =
      erro.code === 'ELOOP' ? 'não é um arquivo comum (link simbólico)' : `não abre (${erro.code})`;
    throw new ErroDeEntrada(`${rotulo}: ${motivo}: ${mostrado}.`);
  }
  try {
    if (!fstatSync(fd).isFile()) {
      throw new ErroDeEntrada(`${rotulo}: não é um arquivo comum: ${mostrado}.`);
    }
    const bytes = lerAteOLimite(fd);
    if (bytes === null) {
      throw new ErroDeEntrada(`${rotulo}: o arquivo é maior que 1 MiB: ${mostrado}.`);
    }
    try {
      return JSON.parse(bytes.toString('utf8'));
    } catch {
      // A mensagem do JSON.parse traz um trecho do arquivo; aqui sai só o caminho.
      throw new ErroDeEntrada(`${rotulo}: não é JSON válido: ${mostrado}.`);
    }
  } finally {
    closeSync(fd);
  }
}

const ehObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const NUMERO_EM_TEXTO = /^-?\d+(\.\d+)?$/;
const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;
const APELIDO = /^\{([^{}]+)\}$/;
// Os nomes que a conferência aceita: letras, números e hífen em cada parte (e "_" entre as partes,
// no export). Outro caractere sai com 2, para nada estranho chegar à saída colada no PR.
const PARTE_DO_NOME = /^[A-Za-z0-9-]+$/;
const NOME_DO_EXPORT = /^[A-Za-z0-9_-]+$/;

// Um valor que o script não sabe ler. O guardar recusa com 2: um valor que a conferência não lê
// nunca vira uma divergência (1) nem um acerto (0).
const invalido = (motivo) => ({ tipo: 'invalido', valor: motivo });

// Um token sem $type, ou com um $type que o script não confere, sai com 2: é o script que precisa
// mudar, não o desenho que diverge.
function recusarTipo(lado, tipo, nome) {
  if (tipo === undefined) throw new ErroDeEntrada(`${lado}: token sem $type: ${escapar(nome)}.`);
  const descrito = typeof tipo === 'string' ? tipo : typeof tipo;
  throw new ErroDeEntrada(`${lado}: tipo não conferido: ${escapar(descrito)} em ${escapar(nome)}.`);
}

// Num grupo, as chaves com "$" são metadados; outra (como um token "$root" do DTCG 2025.10)
// seria um token que a conferência deixaria de fora.
function conferirChavesComDolar(lado, no, caminho, permitidas) {
  for (const chave of Object.keys(no)) {
    if (chave.startsWith('$') && !permitidas.includes(chave)) {
      throw new ErroDeEntrada(
        `${lado}: chave com $ fora do formato: ${escapar([...caminho, chave].join('.'))}.`,
      );
    }
  }
}

// Um token só tem as chaves do formato, que começam com "$". Outra chave seria um token dentro de
// outro, que a conferência deixaria de fora.
function conferirFilhos(lado, token, nome) {
  const filho = Object.keys(token).find((k) => !k.startsWith('$'));
  if (filho !== undefined) {
    throw new ErroDeEntrada(
      `${lado}: token com um filho fora do formato: ${escapar(nome)}.${escapar(filho)}.`,
    );
  }
}

// O hex em minúsculas; o par final "ff" (opaco) cai, para "#rrggbbff" bater com "#rrggbb".
function cor(texto) {
  if (typeof texto !== 'string' || !HEX.test(texto)) return invalido('cor não é um hex em texto');
  const hex = texto.toLowerCase();
  return { tipo: 'cor', valor: hex.length === 9 && hex.endsWith('ff') ? hex.slice(0, 7) : hex };
}

// Só um número finito: um 1e400 no JSON, ou um texto de 400 dígitos, vira Infinity.
function numero(valor, unidade, motivo) {
  return Number.isFinite(valor) ? { tipo: 'numero', valor, unidade } : invalido(motivo);
}

function numeroDaOrigem(valor) {
  const lido = typeof valor === 'string' && NUMERO_EM_TEXTO.test(valor) ? Number(valor) : valor;
  return numero(lido, '', 'número inválido');
}

function fonteDaOrigem(valor) {
  if (typeof valor === 'string') return { tipo: 'texto', valor };
  if (Array.isArray(valor) && valor.every((v) => typeof v === 'string')) {
    return { tipo: 'texto', valor: valor.join(', ') };
  }
  return invalido('fonte inválida');
}

// Os tipos do tokens.json que o script confere, cada um com a função que lê o valor. Um tipo fora
// desta tabela sai com 2.
const LEITORES_DA_ORIGEM = new Map([
  ['color', cor],
  ['fontFamilies', fonteDaOrigem],
  ['spacing', numeroDaOrigem],
  ['fontSizes', numeroDaOrigem],
  ['fontWeights', numeroDaOrigem],
  ['borderRadius', numeroDaOrigem],
  ['borderWidth', numeroDaOrigem],
]);

// A cor do export: o hex e, se houver, a transparência (alpha de 0 a 1) como o par final.
function corDoExport(valor) {
  if (!ehObjeto(valor)) return invalido('cor não é objeto');
  const { hex, alpha = 1 } = valor;
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return invalido('cor sem hex');
  if (typeof alpha !== 'number' || !(alpha >= 0 && alpha <= 1)) {
    return invalido('transparência inválida');
  }
  const par = Math.round(alpha * 255).toString(16).padStart(2, '0');
  return cor(`${hex}${par}`);
}

function medidaDoExport(valor) {
  if (!ehObjeto(valor) || typeof valor.unit !== 'string') return invalido('medida inválida');
  return numero(valor.value, valor.unit === 'px' ? '' : valor.unit, 'medida inválida');
}

const numeroDoExport = (valor) => numero(valor, '', 'número inválido');

const textoDoExport = (valor) =>
  typeof valor === 'string' ? { tipo: 'texto', valor } : invalido('texto que não é string');

// Os tipos do export que o script confere. O FigCraft grava o texto sem $type, com o tipo
// "string" em $extensions; ele é lido à parte, pelo textoDoExport.
const LEITORES_DO_EXPORT = new Map([
  ['color', corDoExport],
  ['dimension', medidaDoExport],
  ['number', numeroDoExport],
]);

// Um token do tokens.json no formato comum; o tipo já vem com o herdado do grupo. O tipo é
// conferido antes do apelido, para um apelido sem $type ou de um tipo novo também sair com 2.
function normalizarDaOrigem(token, tipo, nome) {
  const ler = LEITORES_DA_ORIGEM.get(tipo);
  if (ler === undefined) recusarTipo('tokens.json', tipo, nome);
  // No Tokens Studio, o $extensions de um token pode mudar o valor (um modificador, como alpha).
  if (Object.hasOwn(token, '$extensions')) {
    throw new ErroDeEntrada(`tokens.json: $extensions num token não é conferido: ${escapar(nome)}.`);
  }
  const valor = token.$value;
  const apelido = typeof valor === 'string' && APELIDO.exec(valor);
  if (apelido) {
    // O apelido da origem usa pontos; um "_" faria {cor_tinta_900} bater com {cor.tinta.900}.
    if (apelido[1].includes('_')) return invalido('apelido com _');
    return { tipo: 'apelido', alvo: apelido[1].replaceAll('.', '_') };
  }
  return ler(valor);
}

// Um token do export dtcg do FigCraft no formato comum. O tipo é conferido antes do apelido, como
// na origem.
function normalizarDoExport(token, nome) {
  const { $type: tipo, $value: valor } = token;
  const texto = tipo === undefined && token.$extensions?.[EXTENSAO_DO_FIGCRAFT]?.type === 'string';
  const ler = texto ? textoDoExport : LEITORES_DO_EXPORT.get(tipo);
  if (ler === undefined) recusarTipo('export', tipo, nome);
  const apelido = typeof valor === 'string' && APELIDO.exec(valor);
  if (apelido) {
    const alvo = apelido[1];
    return alvo.startsWith(PREFIXO_DO_EXPORT)
      ? { tipo: 'apelido', alvo: alvo.slice(PREFIXO_DO_EXPORT.length) }
      : { tipo: 'apelido', alvo: null, rotulo: alvo };
  }
  return ler(valor);
}

function guardar(lado, tokens, chave, nome, valor) {
  if (valor.tipo === 'invalido') {
    throw new ErroDeEntrada(`${lado}: valor inválido em ${escapar(nome)}: ${valor.valor}.`);
  }
  if (tokens.has(chave)) {
    throw new ErroDeEntrada(`dois tokens viram a mesma chave depois da normalização: ${escapar(nome)}.`);
  }
  tokens.set(chave, { nome, valor });
}

// Percorre um conjunto do tokens.json; as chaves com "$" são metadados do formato, e o $type do
// grupo passa para os filhos. Cada token achado vai para aoAchar(nome, token, tipo).
function percorrer(no, caminho, aoAchar, profundidade, tipoHerdado) {
  if (profundidade > PROFUNDIDADE_MAXIMA) throw new ErroDeEntrada('tokens.json: grupos fundos demais.');
  const tipoDoGrupo = Object.hasOwn(no, '$type') ? no.$type : tipoHerdado;
  conferirChavesComDolar('tokens.json', no, caminho, CHAVES_DE_GRUPO);
  for (const [chave, filho] of Object.entries(no)) {
    if (chave.startsWith('$')) continue;
    if (!ehObjeto(filho)) {
      throw new ErroDeEntrada(`tokens.json: estrutura inesperada em ${escapar([...caminho, chave].join('.'))}.`);
    }
    const nome = [...caminho, chave];
    if (chave.includes('_')) {
      // No export, "_" separa os grupos: um "_" no nome deixaria duas leituras possíveis.
      throw new ErroDeEntrada(`tokens.json: nome com _ não se normaliza: ${escapar(nome.join('.'))}.`);
    }
    if (!PARTE_DO_NOME.test(chave)) {
      throw new ErroDeEntrada(`tokens.json: nome fora do padrão: ${escapar(nome.join('.'))}.`);
    }
    if (Object.hasOwn(filho, '$value')) {
      conferirFilhos('tokens.json', filho, nome.join('.'));
      const tipo = Object.hasOwn(filho, '$type') ? filho.$type : tipoDoGrupo;
      aoAchar(nome, filho, tipo);
    } else {
      percorrer(filho, nome, aoAchar, profundidade + 1, tipoDoGrupo);
    }
  }
}

function lerOrigem(dados) {
  if (!ehObjeto(dados)) throw new ErroDeEntrada('tokens.json: o arquivo não é um objeto.');
  conferirChavesComDolar('tokens.json', dados, [], CHAVES_DA_RAIZ);
  const tokens = new Map();
  const fora = [];
  for (const [conjunto, no] of Object.entries(dados)) {
    if (conjunto.startsWith('$')) continue;
    if (!ehObjeto(no)) throw new ErroDeEntrada(`tokens.json: conjunto inválido: ${escapar(conjunto)}.`);
    if (CONJUNTOS_FORA.includes(conjunto)) {
      // Fora da conferência, os tokens só são contados: os tipos de movimento não se normalizam.
      let total = 0;
      percorrer(no, [], () => total++, 0, undefined);
      fora.push({ conjunto, total });
    } else if (CONJUNTOS_CONFERIDOS.includes(conjunto)) {
      percorrer(
        no,
        [],
        (nome, token, tipo) =>
          guardar('tokens.json', tokens, nome.join('_'), nome.join('.'), normalizarDaOrigem(token, tipo, nome.join('.'))),
        0,
        undefined,
      );
    } else {
      throw new ErroDeEntrada(
        `tokens.json: conjunto não previsto: ${escapar(conjunto)}. Os conferidos são ${CONJUNTOS_CONFERIDOS.join(', ')}; um tema novo pede mudar este script.`,
      );
    }
  }
  if (tokens.size === 0) throw new ErroDeEntrada('tokens.json: nenhum token para conferir.');
  return { tokens, fora };
}

function lerExport(dados) {
  const grupo = ehObjeto(dados) && ehObjeto(dados.Tokens) ? dados.Tokens.Tokens : undefined;
  if (!ehObjeto(grupo)) {
    throw new ErroDeEntrada('export: precisa ter a coleção "Tokens", grupo "Tokens".');
  }
  const outras = [
    ...Object.keys(dados).filter((k) => !k.startsWith('$') && k !== 'Tokens'),
    ...Object.keys(dados.Tokens).filter((k) => !k.startsWith('$') && k !== 'Tokens'),
  ];
  if (outras.length > 0) {
    throw new ErroDeEntrada(
      `export: só a coleção "Tokens", grupo "Tokens", é conferida; sobrou ${escapar(outras.join(', '))}.`,
    );
  }
  // A raiz, a coleção e o grupo só têm, além dos tokens, os metadados de grupo.
  for (const [no, caminho] of [[dados, []], [dados.Tokens, ['Tokens']], [grupo, ['Tokens', 'Tokens']]]) {
    conferirChavesComDolar('export', no, caminho, CHAVES_DE_GRUPO);
  }
  const modos = dados.Tokens.$extensions?.[EXTENSAO_DO_FIGCRAFT]?.modes;
  if (modos !== undefined && !Array.isArray(modos)) {
    throw new ErroDeEntrada('export: os modos da coleção não vêm numa lista.');
  }
  if (Array.isArray(modos) && modos.length > 1) {
    throw new ErroDeEntrada(
      `export: a coleção tem ${modos.length} modos, e só o modo padrão é conferido; um tema novo pede mudar este script.`,
    );
  }
  const tokens = new Map();
  for (const [chave, token] of Object.entries(grupo)) {
    if (chave.startsWith('$')) continue;
    if (!NOME_DO_EXPORT.test(chave)) {
      throw new ErroDeEntrada(`export: nome fora do padrão: ${escapar(chave)}.`);
    }
    if (!ehObjeto(token) || !Object.hasOwn(token, '$value')) {
      throw new ErroDeEntrada(`export: estrutura inesperada em ${escapar(chave)}.`);
    }
    conferirFilhos('export', token, chave);
    guardar('export', tokens, chave, comPontos(chave), normalizarDoExport(token, comPontos(chave)));
  }
  if (tokens.size === 0) throw new ErroDeEntrada('export: nenhum token para conferir.');
  return tokens;
}

// Segue a cadeia de apelidos até um valor solto. Alvo ausente ou mais de SALTOS_MAXIMOS saltos dão
// null; um ciclo também chega ao limite. O limite deixa a conferência linear mesmo num export com
// cadeias enormes.
function resolver(tokens, valor) {
  let atual = valor;
  for (let saltos = 0; atual.tipo === 'apelido'; saltos += 1) {
    if (saltos === SALTOS_MAXIMOS || atual.alvo === null || !tokens.has(atual.alvo)) return null;
    atual = tokens.get(atual.alvo).valor;
  }
  return atual;
}

function mostrarSolto(valor) {
  if (valor.tipo === 'cor') return valor.valor;
  if (valor.tipo === 'numero') return `${valor.valor}${escapar(valor.unidade)}`;
  return escapar(JSON.stringify(valor.valor));
}

function mostrar(tokens, valor) {
  if (!valor) return '(ausente)';
  if (valor.tipo !== 'apelido') return mostrarSolto(valor);
  const alvo = valor.alvo === null ? valor.rotulo : comPontos(valor.alvo);
  const resolvido = resolver(tokens, valor);
  return `{${escapar(alvo)}} = ${resolvido ? mostrarSolto(resolvido) : '(não resolvido)'}`;
}

// a vem da origem e b do export. Dois apelidos batem quando apontam para o mesmo token e cada um
// se resolve no próprio lado: o mesmo apelido quebrado nos dois lados não é acerto.
function iguais(a, b, daOrigem, doExport) {
  if (a.tipo === 'apelido' || b.tipo === 'apelido') {
    // O alvo da origem nunca é null; um apelido de um lado só nunca bate.
    return (
      a.tipo === b.tipo &&
      a.alvo === b.alvo &&
      resolver(daOrigem, a) !== null &&
      resolver(doExport, b) !== null
    );
  }
  return a.tipo === b.tipo && a.valor === b.valor && (a.unidade ?? '') === (b.unidade ?? '');
}

// Conta, na lista das variáveis (variable.export no formato json), as da coleção "Tokens".
function contarVariaveis(lista) {
  const meta = ehObjeto(lista) ? lista.meta : undefined;
  if (!ehObjeto(meta) || !ehObjeto(meta.variableCollections) || !ehObjeto(meta.variables)) {
    throw new ErroDeEntrada(
      'lista: precisa ter meta.variableCollections e meta.variables, como o variable.export no formato json.',
    );
  }
  const colecoes = Object.values(meta.variableCollections).filter((c) => c?.name === 'Tokens');
  if (colecoes.length !== 1) {
    throw new ErroDeEntrada(`lista: precisa ter uma coleção Tokens, e tem ${colecoes.length}.`);
  }
  const { id } = colecoes[0];
  // Sem o id, a comparação abaixo seria undefined === undefined e contaria qualquer variável.
  if (typeof id !== 'string') throw new ErroDeEntrada('lista: a coleção Tokens não tem id.');
  return Object.values(meta.variables).filter((v) => v?.variableCollectionId === id).length;
}

// A contagem da lista pega a variável que o export deixou de fora sem avisar.
function conferirContagem(doExport, contagem) {
  if (doExport.size === contagem) return;
  const motivo =
    doExport.size < contagem ? 'o export deixou alguma de fora' : 'o export tem tokens a mais';
  throw new ErroDeEntrada(
    `export: ${doExport.size} tokens, mas a coleção Tokens tem ${contagem} variáveis; ${motivo}.`,
  );
}

function conferir(origem, exportado, lista) {
  const { tokens: daOrigem, fora } = lerOrigem(origem);
  const doExport = lerExport(exportado);
  const contagem = contarVariaveis(lista);
  conferirContagem(doExport, contagem);
  const achados = [];
  for (const [chave, { nome, valor }] of daOrigem) {
    const outro = doExport.get(chave);
    if (!outro) achados.push({ tipo: 'falta', nome, a: valor, b: null });
    else if (!iguais(valor, outro.valor, daOrigem, doExport)) achados.push({ tipo: 'diverge', nome, a: valor, b: outro.valor });
  }
  for (const [chave, { nome, valor }] of doExport) {
    if (!daOrigem.has(chave)) achados.push({ tipo: 'sobra', nome, a: null, b: valor });
  }
  const linhas = [
    ...fora.map((f) => `Exceção declarada: ${f.conjunto} (${f.total} tokens, só no tokens.json).`),
    `Contagem conferida: ${contagem} variáveis na coleção e ${doExport.size} tokens no export.`,
    `Conferidos: ${daOrigem.size} tokens no tokens.json e ${doExport.size} no export.`,
    ...achados.map(
      (x) =>
        `${x.tipo.padEnd(9)}${escapar(x.nome)}  tokens.json: ${mostrar(daOrigem, x.a)}  export: ${mostrar(doExport, x.b)}`,
    ),
  ];
  const conta = (tipo) => achados.filter((x) => x.tipo === tipo).length;
  linhas.push(
    achados.length === 0
      ? 'Resultado: 0 divergências.'
      : `Resultado: ${achados.length} ${achados.length === 1 ? 'divergência' : 'divergências'} (${conta('falta')} falta, ${conta('sobra')} sobra, ${conta('diverge')} diverge).`,
  );
  return { linhas, divergencias: achados.length };
}

function principal() {
  let valores;
  try {
    // multiple, para um argumento repetido sair com 2 em vez de valer só o último.
    ({ values: valores } = parseArgs({
      options: {
        origem: { type: 'string', multiple: true },
        export: { type: 'string', multiple: true },
        lista: { type: 'string', multiple: true },
      },
      strict: true,
    }));
  } catch {
    valores = {};
  }
  // Cada argumento vem numa lista (multiple); cada lista precisa ter um caminho só.
  const argumentos = [valores.origem, valores.export, valores.lista];
  if (!argumentos.every((caminhos) => caminhos?.length === 1)) {
    process.stderr.write(`${USO}\n`);
    return 2;
  }
  const [[caminhoDaOrigem], [caminhoDoExport], [caminhoDaLista]] = argumentos;
  try {
    const origem = lerJson(caminhoDaOrigem, 'tokens.json');
    const exportado = lerJson(caminhoDoExport, 'export');
    const lista = lerJson(caminhoDaLista, 'lista');
    const { linhas, divergencias } = conferir(origem, exportado, lista);
    process.stdout.write(
      `Conferência dos tokens: ${mostrarCaminho(caminhoDaOrigem)} × ${mostrarCaminho(caminhoDoExport)}, com a lista ${mostrarCaminho(caminhoDaLista)}\n${linhas.join('\n')}\n`,
    );
    return divergencias === 0 ? 0 : 1;
  } catch (erro) {
    // Um erro que não é de entrada também sai com 2, para nunca parecer uma divergência (1).
    const mensagem = erro instanceof ErroDeEntrada ? erro.message : `erro inesperado: ${erro.message}`;
    process.stderr.write(`${escapar(mensagem)}\n`);
    return 2;
  }
}

process.exitCode = principal();
