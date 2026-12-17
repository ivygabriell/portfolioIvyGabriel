#!/usr/bin/env node
// Gera o src/estilos/tokens.css a partir do src/estilos/tokens.json: cada token vira uma
// propriedade CSS, com os grupos no nome ({ espaco: { curto } } vira --espaco-curto). O
// formato é o do Design Tokens Community Group: um token é um objeto com $value.
// https://www.designtokens.org/tr/drafts/format/
//
// Uso: npm run tokens, depois de mudar o tokens.json. Os dois arquivos vão ao Git, e um
// teste falha quando o CSS fica para trás.
// Código 0: gravou. Código 1: o arquivo falta ou tem um token inválido.
import { readFileSync, writeFileSync } from 'node:fs';
import { mensagem } from './apoio.mjs';

const ORIGEM = 'src/estilos/tokens.json';
const DESTINO = 'src/estilos/tokens.css';

const NOME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// O valor não fecha a regra, não abre comentário e não busca nada na rede.
const VALOR = /^(?!.*(?:\/\*|url\())[\w\s#%.,()+*/'"-]*\S$/is;

/**
 * @param {unknown} grupo
 * @param {string[]} caminho
 * @returns {Array<[propriedade: string, valor: string]>}
 */
function propriedades(grupo, caminho) {
  const nome = caminho.join('.');
  if (typeof grupo !== 'object' || grupo === null)
    throw new Error(`${nome}: um token é um objeto com $value.`);

  if ('$value' in grupo) {
    const { $value: valor } = grupo;
    if (typeof valor !== 'number' && (typeof valor !== 'string' || !VALOR.test(valor)))
      throw new Error(`${nome}: o valor não é um número nem um texto simples de CSS.`);
    return [[`--${caminho.join('-')}`, String(valor)]];
  }

  return Object.entries(grupo)
    .filter(([chave]) => !chave.startsWith('$'))
    .flatMap(([chave, filho]) => {
      if (!NOME.test(chave))
        throw new Error(`${[...caminho, chave].join('.')}: use minúsculas, números e hífen.`);
      return propriedades(filho, [...caminho, chave]);
    });
}

/**
 * @param {unknown} tokens
 * @returns {string}
 */
export function gerarTokens(tokens) {
  const lista = propriedades(tokens, []);
  if (lista.length === 0) throw new Error('nenhum token no arquivo.');

  const nomes = lista.map(([propriedade]) => propriedade);
  const repetido = nomes.find((nome, i) => nomes.indexOf(nome) !== i);
  if (repetido) throw new Error(`dois tokens viram ${repetido}.`);

  const linhas = lista.map(([propriedade, valor]) => `  ${propriedade}: ${valor};\n`);
  return `/* Gerado de ${ORIGEM} pelo npm run tokens. Não edite aqui. */\n:root {\n${linhas.join('')}}\n`;
}

if (import.meta.main) {
  try {
    writeFileSync(DESTINO, gerarTokens(JSON.parse(readFileSync(ORIGEM, 'utf8'))));
    console.log(`Tokens: ${DESTINO} gravado.`);
  } catch (erro) {
    console.error(`Tokens: ${ORIGEM}: ${mensagem(erro)}`);
    process.exitCode = 1;
  }
}
