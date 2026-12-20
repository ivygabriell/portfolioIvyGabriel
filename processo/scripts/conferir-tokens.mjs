#!/usr/bin/env node
// Confere os tokens do desenho (issue #95): o processo/telas/tokens.json, que é a origem, contra
// um export do FigCraft no formato dtcg (variable.export com {"format":"dtcg"}). Só lê os dois
// arquivos; nunca grava nada, e o tokens.json nunca é regravado a partir do export.
//
// Uso: node processo/scripts/conferir-tokens.mjs --origem <tokens.json> --export <export.json>
// Saída: 0 quando os dois lados batem, 1 quando há divergência, 2 quando a entrada é inválida.
//
// Normalização, para os dois lados virarem a mesma coisa:
// - nomes: no tokens.json, o caminho dentro do conjunto (sem "primitivos" ou "semantico/claro"),
//   com "." trocado por "_"; no export, o nome da variável do grupo "Tokens" da coleção "Tokens",
//   como está (cor.papel.50 e cor_papel_50 viram a mesma chave). A saída mostra o nome com ".";
// - cores: o hex em minúsculas ("#FBF7F0" e {hex:"#fbf7f0"} batem);
// - medidas e pesos: o número ("16" e {unit:"px", value:16} batem; outra unidade diverge);
// - fontes: o texto (["Bricolage Grotesque"] e "Bricolage Grotesque" batem);
// - apelidos: o token para onde apontam ({cor.tinta.900} e {Tokens.Tokens.cor_tinta_900} batem),
//   e um apelido trocado por um valor solto diverge, mesmo com o mesmo valor.
// O conjunto "movimento" só existe no tokens.json e fica fora da conferência (exceção declarada).
import { closeSync, constants, fstatSync, openSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const USO =
  'Uso: node processo/scripts/conferir-tokens.mjs --origem <tokens.json> --export <export.json>';
const LIMITE_DE_BYTES = 1024 * 1024;
const PROFUNDIDADE_MAXIMA = 32;
const CONJUNTOS_FORA = ['movimento'];
const PREFIXO_DO_EXPORT = 'Tokens.Tokens.';
const TIPOS_NUMERICOS = new Set([
  'spacing',
  'fontSizes',
  'fontWeights',
  'borderRadius',
  'borderWidth',
  'dimension',
  'number',
]);

class ErroDeEntrada extends Error {}

// Escapa caracteres de controle e de direção do texto antes de mostrar no terminal: os nomes e os
// valores vêm de arquivos de fora.
function escapar(texto) {
  return String(texto).replace(
    /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}

const comPontos = (chave) => chave.replaceAll('_', '.');

// Abre sem seguir link simbólico, confere que é um arquivo comum de até 1 MiB e só então lê.
function lerJson(caminho, rotulo) {
  if (!caminho.endsWith('.json')) {
    throw new ErroDeEntrada(`${rotulo}: o caminho precisa terminar em .json (${escapar(caminho)}).`);
  }
  let fd;
  try {
    fd = openSync(caminho, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  } catch (erro) {
    const motivo =
      erro.code === 'ELOOP' ? 'não é um arquivo comum (link simbólico)' : `não abre (${erro.code})`;
    throw new ErroDeEntrada(`${rotulo}: ${motivo}: ${escapar(caminho)}.`);
  }
  try {
    const info = fstatSync(fd);
    if (!info.isFile()) {
      throw new ErroDeEntrada(`${rotulo}: não é um arquivo comum: ${escapar(caminho)}.`);
    }
    if (info.size > LIMITE_DE_BYTES) {
      throw new ErroDeEntrada(`${rotulo}: o arquivo é maior que 1 MiB: ${escapar(caminho)}.`);
    }
    const bytes = readFileSync(fd);
    if (bytes.length > LIMITE_DE_BYTES) {
      throw new ErroDeEntrada(`${rotulo}: o arquivo é maior que 1 MiB: ${escapar(caminho)}.`);
    }
    try {
      return JSON.parse(bytes.toString('utf8'));
    } catch (erro) {
      throw new ErroDeEntrada(`${rotulo}: não é JSON válido (${escapar(erro.message)}).`);
    }
  } finally {
    closeSync(fd);
  }
}

const ehObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const NUMERO_EM_TEXTO = /^-?\d+(\.\d+)?$/;
const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;
const APELIDO = /^\{([^{}]+)\}$/;

const invalido = (motivo) => ({ tipo: 'invalido', valor: motivo });

function cor(texto) {
  return typeof texto === 'string' && HEX.test(texto)
    ? { tipo: 'cor', valor: texto.toLowerCase() }
    : invalido('cor sem hex');
}

// Um token do tokens.json no formato comum.
function normalizarDaOrigem(token) {
  const { $type: tipo, $value: valor } = token;
  const apelido = typeof valor === 'string' && APELIDO.exec(valor);
  if (apelido) return { tipo: 'apelido', alvo: apelido[1].replaceAll('.', '_') };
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
  return invalido(`tipo não conferido: ${tipo}`);
}

// Um token do export dtcg do FigCraft no formato comum.
function normalizarDoExport(token) {
  const { $type: tipo, $value: valor } = token;
  const apelido = typeof valor === 'string' && APELIDO.exec(valor);
  if (apelido) {
    const alvo = apelido[1];
    return alvo.startsWith(PREFIXO_DO_EXPORT)
      ? { tipo: 'apelido', alvo: alvo.slice(PREFIXO_DO_EXPORT.length) }
      : { tipo: 'apelido', alvo: null, rotulo: alvo };
  }
  if (tipo === 'color') return ehObjeto(valor) ? cor(valor.hex) : invalido('cor sem hex');
  if (tipo === 'dimension') {
    if (ehObjeto(valor) && typeof valor.value === 'number' && typeof valor.unit === 'string') {
      return { tipo: 'numero', valor: valor.value, unidade: valor.unit === 'px' ? '' : valor.unit };
    }
    return invalido('medida inválida');
  }
  if (tipo === 'number' && typeof valor === 'number') {
    return { tipo: 'numero', valor, unidade: '' };
  }
  if (tipo === undefined && typeof valor === 'string') return { tipo: 'texto', valor };
  return invalido(`tipo não conferido: ${tipo}`);
}

function guardar(tokens, chave, nome, valor) {
  if (tokens.has(chave)) {
    throw new ErroDeEntrada(`dois tokens viram a mesma chave depois da normalização: ${escapar(nome)}.`);
  }
  tokens.set(chave, { nome, valor });
}

// Percorre um conjunto do tokens.json; as chaves com "$" são metadados do formato.
function percorrer(no, caminho, tokens, profundidade) {
  if (profundidade > PROFUNDIDADE_MAXIMA) throw new ErroDeEntrada('tokens.json: grupos fundos demais.');
  for (const [chave, filho] of Object.entries(no)) {
    if (chave.startsWith('$')) continue;
    if (!ehObjeto(filho)) {
      throw new ErroDeEntrada(`tokens.json: estrutura inesperada em ${escapar([...caminho, chave].join('.'))}.`);
    }
    const nome = [...caminho, chave];
    if (Object.hasOwn(filho, '$value')) {
      guardar(tokens, nome.join('_'), nome.join('.'), normalizarDaOrigem(filho));
    } else {
      percorrer(filho, nome, tokens, profundidade + 1);
    }
  }
}

function lerOrigem(dados) {
  if (!ehObjeto(dados)) throw new ErroDeEntrada('tokens.json: o arquivo não é um objeto.');
  const tokens = new Map();
  const fora = [];
  for (const [conjunto, no] of Object.entries(dados)) {
    if (conjunto.startsWith('$')) continue;
    if (!ehObjeto(no)) throw new ErroDeEntrada(`tokens.json: conjunto inválido: ${escapar(conjunto)}.`);
    if (CONJUNTOS_FORA.includes(conjunto)) {
      const ignorados = new Map();
      percorrer(no, [], ignorados, 0);
      fora.push({ conjunto, total: ignorados.size });
    } else {
      percorrer(no, [], tokens, 0);
    }
  }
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
  const tokens = new Map();
  for (const [chave, token] of Object.entries(grupo)) {
    if (chave.startsWith('$')) continue;
    if (!ehObjeto(token) || !Object.hasOwn(token, '$value')) {
      throw new ErroDeEntrada(`export: estrutura inesperada em ${escapar(chave)}.`);
    }
    guardar(tokens, chave, comPontos(chave), normalizarDoExport(token));
  }
  return tokens;
}

// Segue a cadeia de apelidos até um valor solto; ciclo ou alvo ausente dá null.
function resolver(tokens, valor) {
  const vistos = new Set();
  let atual = valor;
  while (atual.tipo === 'apelido') {
    if (atual.alvo === null || vistos.has(atual.alvo) || !tokens.has(atual.alvo)) return null;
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

function iguais(a, b) {
  if (a.tipo === 'apelido' || b.tipo === 'apelido') {
    return a.tipo === b.tipo && a.alvo !== null && a.alvo === b.alvo;
  }
  if (a.tipo === 'invalido' || b.tipo === 'invalido') return false;
  return a.tipo === b.tipo && a.valor === b.valor && (a.unidade ?? '') === (b.unidade ?? '');
}

function conferir(origem, exportado) {
  const { tokens: daOrigem, fora } = lerOrigem(origem);
  const doExport = lerExport(exportado);
  const achados = [];
  for (const [chave, { nome, valor }] of daOrigem) {
    const outro = doExport.get(chave);
    if (!outro) achados.push({ tipo: 'falta', nome, a: valor, b: null });
    else if (!iguais(valor, outro.valor)) achados.push({ tipo: 'diverge', nome, a: valor, b: outro.valor });
  }
  for (const [chave, { nome, valor }] of doExport) {
    if (!daOrigem.has(chave)) achados.push({ tipo: 'sobra', nome, a: null, b: valor });
  }
  const linhas = [
    ...fora.map((f) => `Exceção declarada: ${f.conjunto} (${f.total} tokens, só no tokens.json).`),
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
      options: { origem: { type: 'string' }, export: { type: 'string' } },
      strict: true,
    }));
  } catch {
    valores = {};
  }
  if (!valores.origem || !valores.export) {
    process.stderr.write(`${USO}\n`);
    return 2;
  }
  try {
    const origem = lerJson(valores.origem, 'tokens.json');
    const exportado = lerJson(valores.export, 'export');
    const { linhas, divergencias } = conferir(origem, exportado);
    process.stdout.write(
      `Conferência dos tokens: ${escapar(valores.origem)} × ${escapar(valores.export)}\n${linhas.join('\n')}\n`,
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
