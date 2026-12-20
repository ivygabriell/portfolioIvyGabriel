#!/usr/bin/env node
// A soma do node_modules, para os verificadores que rodam "pela cópia" no CI. Eles vêm de
// uma cópia feita antes do código do PR, mas carregam o pdfjs-dist, o ExifReader, o jsdom
// e o Lighthouse do node_modules, que os testes e o build do PR podem alterar. O CI grava a
// soma logo depois do npm ci e confere antes de cada passo pela cópia.
//
// Uso:
//   node scripts/node-modules.mjs            escreve "soma=<sha256>" (para o $GITHUB_OUTPUT)
//   node scripts/node-modules.mjs conferir   compara com $SOMA_DO_NODE_MODULES
// Código 0: a soma confere (ou foi escrita). Código 2: não confere, ou não deu para somar.
//
// A soma cobre o caminho, o tipo e o conteúdo de cada arquivo, e o destino de cada link.
// Ficam de fora só os caches que as ferramentas escrevem durante o CI, na raiz do
// node_modules: nenhum módulo é carregado deles.
// Limite conhecido: um passo do PR pode alterar a própria cópia dos verificadores; a
// separação em jobs está na issue #43.
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { join } from 'node:path';
import { mensagem } from './apoio.mjs';

const PASTA = 'node_modules';
const CACHES = new Set(['.cache', '.vite', '.vite-temp', '.vitest-cache']);

function somar() {
  const soma = createHash('sha256');
  /** @param {string} pasta */
  const visitar = (pasta) => {
    const nomes = readdirSync(pasta).sort();
    for (const nome of nomes) {
      if (pasta === PASTA && CACHES.has(nome)) continue;
      const caminho = join(pasta, nome);
      const info = lstatSync(caminho);
      if (info.isSymbolicLink()) soma.update(`L ${caminho}\0${readlinkSync(caminho)}\0`);
      else if (info.isDirectory()) {
        soma.update(`D ${caminho}\0`);
        visitar(caminho);
      } else if (info.isFile()) {
        soma.update(`F ${caminho}\0${info.size}\0`);
        soma.update(readFileSync(caminho));
      } else throw new Error(`${caminho} não é arquivo, pasta nem link.`);
    }
  };
  visitar(PASTA);
  return soma.digest('hex');
}

try {
  const modo = process.argv[2];
  if (modo !== undefined && modo !== 'conferir')
    throw new Error(`modo desconhecido "${modo}"; use conferir ou nenhum.`);
  const soma = somar();
  if (modo === 'conferir') {
    const esperada = process.env.SOMA_DO_NODE_MODULES ?? '';
    if (!/^[0-9a-f]{64}$/.test(esperada))
      throw new Error('falta a soma gravada depois do npm ci (SOMA_DO_NODE_MODULES).');
    if (soma !== esperada)
      throw new Error('o node_modules mudou depois do npm ci; os verificadores não rodam nele.');
    console.log('node_modules igual ao do npm ci.');
  } else console.log(`soma=${soma}`);
} catch (erro) {
  console.error(`node_modules: não deu para conferir, ${mensagem(erro)}`);
  process.exitCode = 2;
}
