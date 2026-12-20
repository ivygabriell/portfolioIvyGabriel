#!/usr/bin/env node
// Confere os tokens do desenho (issue #95): o processo/telas/tokens.json, que é a origem, contra
// um export do FigCraft no formato dtcg (variable.export com {"format":"dtcg"}). Só lê os dois
// arquivos; nunca grava nada, e o tokens.json nunca é regravado a partir do export.
//
// Uso: node processo/scripts/conferir-tokens.mjs --origem <tokens.json> --export <export.json>
//        [--contagem <N>]
// Saída: 0 quando os dois lados batem, 1 quando há divergência, 2 quando a entrada é inválida.
// --contagem é o número de variáveis da coleção "Tokens" no FigCraft (variable.list): o
// variable.export deixa de fora, só com um aviso, a variável cujo nome repete o de outra, e o
// arquivo não guarda o aviso. Com --contagem, um export com outro número de tokens sai com 2.
//
// Normalização, para os dois lados virarem a mesma coisa:
// - nomes: no tokens.json, o caminho dentro do conjunto (sem "primitivos" ou "semantico/claro"),
//   com "." trocado por "_"; no export, o nome da variável do grupo "Tokens" da coleção "Tokens",
//   como está (cor.papel.50 e cor_papel_50 viram a mesma chave). A saída mostra o nome com ".";
// - cores: o hex em minúsculas ("#FBF7F0" e {hex:"#fbf7f0"} batem); a transparência do export
//   (alpha menor que 1) entra no hex como o par final ("#fbf7f080");
// - medidas e pesos: o número ("16" e {unit:"px", value:16} batem; outra unidade diverge); um
//   token "number" do export também vale pelo número;
// - fontes: o texto (["Bricolage Grotesque"] e "Bricolage Grotesque" com o tipo "string" em
//   $extensions batem);
// - apelidos: o token para onde apontam ({cor.tinta.900} e {Tokens.Tokens.cor_tinta_900} batem),
//   e um apelido trocado por um valor solto diverge, mesmo com o mesmo valor. Uma cadeia de mais
//   de 64 apelidos fica como não resolvida.
// O conjunto "movimento" só existe no tokens.json e fica fora da conferência (exceção declarada).
// O $type de um grupo dos conjuntos do tokens.json vale para os tokens dele que não têm o
// próprio (DTCG). O $type na raiz do tokens.json e no export não é herdado: lá todo token traz o
// seu, e um token sem ele sai com 2.
// Saem com 2, porque a conferência não segue com uma entrada que ela não cobre: um conjunto que o
// script não conhece, um nome com "_" no tokens.json ou fora do padrão, um token (apelido ou não)
// sem $type ou com um $type que o script não confere, um token com um filho fora do formato, uma
// chave com "$" fora dos metadados, mais de um modo ou modos fora de uma lista no export, outra
// coleção ou grupo no export e um lado sem tokens. A lista completa está no passo "Confira as
// duas fontes" de processo/agentes/designer.md.
// Limite conhecido: o export não guarda o tipo dos números, então um fontWeights e um spacing com
// o mesmo número batem.
import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs';
import { homedir } from 'node:os';
import { parseArgs } from 'node:util';

const USO =
  'Uso: node processo/scripts/conferir-tokens.mjs --origem <tokens.json> --export <export.json> [--contagem <N>]';
const LIMITE_DE_BYTES = 1024 * 1024;
const PROFUNDIDADE_MAXIMA = 32;
const SALTOS_MAXIMOS = 64;
const CONJUNTOS_CONFERIDOS = ['primitivos', 'semantico/claro'];
const CONJUNTOS_FORA = ['movimento'];
const EXTENSAO_DO_FIGCRAFT = 'ai.storyteller.figcraft';
const PREFIXO_DO_EXPORT = 'Tokens.Tokens.';
const CHAVES_DE_GRUPO = ['$type', '$description', '$extensions', '$deprecated'];
const CHAVES_DA_RAIZ = ['$themes', '$metadata', ...CHAVES_DE_GRUPO];
const TIPOS_NUMERICOS = new Set([
  'spacing',
  'fontSizes',
  'fontWeights',
  'borderRadius',
  'borderWidth',
]);

class ErroDeEntrada extends Error {}

// Escapa antes de mostrar no terminal os caracteres de controle (C0, DEL, C1), os invisíveis e de
// direção do texto (a classe Unicode Cf, com as tags de U+E0000), as letras de preenchimento que não
// aparecem (U+115F, U+1160, U+3164, U+FFA0) e o U+034F, os separadores de linha e a crase:
// os nomes e os valores vêm de arquivos de fora, e a saída vai colada num PR, dentro de um bloco
// de código que uma crase poderia fechar.
function escapar(texto) {
  return String(texto).replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Cs}\u034f\u115f\u1160\u3164\uffa0`]/gu, (c) => {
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
  if (typeof texto !== 'string' || !HEX.test(texto)) return invalido('cor sem hex');
  const hex = texto.toLowerCase();
  return { tipo: 'cor', valor: hex.length === 9 && hex.endsWith('ff') ? hex.slice(0, 7) : hex };
}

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

// Um token do tokens.json no formato comum; o tipo já vem com o herdado do grupo. O tipo é
// conferido antes do apelido, para um apelido sem $type ou de um tipo novo também sair com 2.
function normalizarDaOrigem(token, tipo, nome) {
  if (tipo !== 'color' && tipo !== 'fontFamilies' && !TIPOS_NUMERICOS.has(tipo)) {
    recusarTipo('tokens.json', tipo, nome);
  }
  const valor = token.$value;
  const apelido = typeof valor === 'string' && APELIDO.exec(valor);
  if (apelido) {
    // O apelido da origem usa pontos; um "_" faria {cor_tinta_900} bater com {cor.tinta.900}.
    if (apelido[1].includes('_')) return invalido('apelido com _');
    return { tipo: 'apelido', alvo: apelido[1].replaceAll('.', '_') };
  }
  if (tipo === 'color') return cor(valor);
  if (TIPOS_NUMERICOS.has(tipo)) {
    if (typeof valor === 'number' && Number.isFinite(valor)) {
      return { tipo: 'numero', valor, unidade: '' };
    }
    if (typeof valor === 'string' && NUMERO_EM_TEXTO.test(valor)) {
      return { tipo: 'numero', valor: Number(valor), unidade: '' };
    }
    return invalido(`número inválido em ${tipo}`);
  }
  if (tipo === 'fontFamilies') {
    if (typeof valor === 'string') return { tipo: 'texto', valor };
    if (Array.isArray(valor) && valor.every((v) => typeof v === 'string')) {
      return { tipo: 'texto', valor: valor.join(', ') };
    }
    return invalido('fonte inválida');
  }
  // Um tipo aceito acima sem um ramo aqui também sai com 2, em vez de virar fonte.
  return recusarTipo('tokens.json', tipo, nome);
}

// Um token do export dtcg do FigCraft no formato comum. O FigCraft grava o texto sem $type, com
// o tipo "string" em $extensions. O tipo é conferido antes do apelido, como na origem.
function normalizarDoExport(token, nome) {
  const { $type: tipo, $value: valor } = token;
  const marcado = token.$extensions?.[EXTENSAO_DO_FIGCRAFT]?.type === 'string';
  const texto = tipo === undefined && marcado;
  if (!texto && tipo !== 'color' && tipo !== 'dimension' && tipo !== 'number') {
    recusarTipo('export', tipo, nome);
  }
  const apelido = typeof valor === 'string' && APELIDO.exec(valor);
  if (apelido) {
    const alvo = apelido[1];
    return alvo.startsWith(PREFIXO_DO_EXPORT)
      ? { tipo: 'apelido', alvo: alvo.slice(PREFIXO_DO_EXPORT.length) }
      : { tipo: 'apelido', alvo: null, rotulo: alvo };
  }
  if (tipo === 'color') return corDoExport(valor);
  if (tipo === 'dimension') {
    if (ehObjeto(valor) && typeof valor.value === 'number' && typeof valor.unit === 'string') {
      return { tipo: 'numero', valor: valor.value, unidade: valor.unit === 'px' ? '' : valor.unit };
    }
    return invalido('medida inválida');
  }
  if (tipo === 'number') {
    return typeof valor === 'number'
      ? { tipo: 'numero', valor, unidade: '' }
      : invalido('número inválido');
  }
  if (texto) {
    return typeof valor === 'string' ? { tipo: 'texto', valor } : invalido('texto que não é string');
  }
  // Um tipo aceito acima sem um ramo aqui também sai com 2, em vez de virar texto.
  return recusarTipo('export', tipo, nome);
}

function guardar(tokens, chave, nome, valor) {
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
          guardar(tokens, nome.join('_'), nome.join('.'), normalizarDaOrigem(token, tipo, nome.join('.'))),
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
  conferirChavesComDolar('export', dados, [], CHAVES_DE_GRUPO);
  conferirChavesComDolar('export', dados.Tokens, ['Tokens'], CHAVES_DE_GRUPO);
  conferirChavesComDolar('export', grupo, ['Tokens', 'Tokens'], CHAVES_DE_GRUPO);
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
    guardar(tokens, chave, comPontos(chave), normalizarDoExport(token, comPontos(chave)));
  }
  if (tokens.size === 0) throw new ErroDeEntrada('export: nenhum token para conferir.');
  return tokens;
}

// Segue a cadeia de apelidos até um valor solto; ciclo, alvo ausente ou mais de SALTOS_MAXIMOS
// saltos dão null. O limite deixa a conferência linear mesmo num export com cadeias enormes.
function resolver(tokens, valor) {
  const vistos = new Set();
  let atual = valor;
  while (atual.tipo === 'apelido') {
    if (atual.alvo === null || vistos.has(atual.alvo) || !tokens.has(atual.alvo)) return null;
    if (vistos.size >= SALTOS_MAXIMOS) return null;
    vistos.add(atual.alvo);
    atual = tokens.get(atual.alvo).valor;
  }
  return atual;
}

function mostrarSolto(valor) {
  if (valor.tipo === 'cor') return valor.valor;
  if (valor.tipo === 'numero') return `${valor.valor}${escapar(valor.unidade)}`;
  if (valor.tipo === 'texto') return escapar(JSON.stringify(valor.valor));
  return `(inválido: ${escapar(valor.valor)})`;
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
  if (a.tipo === 'invalido' || b.tipo === 'invalido') return false;
  return a.tipo === b.tipo && a.valor === b.valor && (a.unidade ?? '') === (b.unidade ?? '');
}

// A contagem de variáveis da coleção no FigCraft pega o que o export deixou de fora sem avisar.
function conferirContagem(doExport, contagem) {
  if (contagem === undefined || doExport.size === contagem) return;
  const motivo =
    doExport.size < contagem ? 'o export deixou alguma de fora' : 'o export tem tokens a mais';
  throw new ErroDeEntrada(
    `export: ${doExport.size} tokens, mas a coleção Tokens tem ${contagem} variáveis; ${motivo}.`,
  );
}

function conferir(origem, exportado, contagem) {
  const { tokens: daOrigem, fora } = lerOrigem(origem);
  const doExport = lerExport(exportado);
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
    ...(contagem === undefined
      ? ['Contagem não conferida: falta o --contagem.']
      : [`Contagem conferida: ${contagem} variáveis na coleção e ${doExport.size} tokens no export.`]),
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
    ({ values: valores } = parseArgs({
      options: { origem: { type: 'string' }, export: { type: 'string' }, contagem: { type: 'string' } },
      strict: true,
    }));
  } catch {
    valores = {};
  }
  if (!valores.origem || !valores.export) {
    process.stderr.write(`${USO}\n`);
    return 2;
  }
  if (valores.contagem !== undefined && !/^\d+$/.test(valores.contagem)) {
    process.stderr.write('--contagem precisa ser um número inteiro: o de variáveis da coleção Tokens.\n');
    return 2;
  }
  const contagem = valores.contagem === undefined ? undefined : Number(valores.contagem);
  try {
    const origem = lerJson(valores.origem, 'tokens.json');
    const exportado = lerJson(valores.export, 'export');
    const { linhas, divergencias } = conferir(origem, exportado, contagem);
    process.stdout.write(
      `Conferência dos tokens: ${mostrarCaminho(valores.origem)} × ${mostrarCaminho(valores.export)}\n${linhas.join('\n')}\n`,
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
