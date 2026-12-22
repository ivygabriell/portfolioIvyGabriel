#!/usr/bin/env node
// A soma de um dist/ aprovado, para os testes de tela servirem no CI o mesmo build que o
// conferir-build aprovou (issue #141). O job das verificações grava a soma logo depois de
// guardar o dist/ conferido, e cada job de tela confere a do artefato baixado antes de servir.
//
// Uso (a pasta vem de PASTA_DO_DIST):
//   node scripts/soma-do-dist.mjs            escreve "soma=<sha256>" (para o $GITHUB_OUTPUT)
//   node scripts/soma-do-dist.mjs conferir   compara com $SOMA_DO_DIST
// Código 0: a soma confere (ou foi escrita). Código 2: não confere, ou não deu para somar.
//
// A soma cobre o caminho relativo, o tamanho e o conteúdo de cada arquivo, escondidos
// inclusive. Ficam de fora as permissões, que o artefato do GitHub não guarda, e as pastas,
// que só existem pelos arquivos. Um link falha, inclusive a própria pasta: o artefato
// levaria o arquivo para onde ele aponta, e o dist/ não tem links.
// https://github.com/actions/upload-artifact/tree/v7.0.2#permission-loss
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { mensagem } from './apoio.mjs';

class Divergencia extends Error {}

/** @param {string} pasta */
function somar(pasta) {
  // Sem a barra do fim ("link/", "link/."), com que o sistema seguiria o link.
  const raiz = resolve(pasta);
  if (!lstatSync(raiz).isDirectory()) throw new Error(`${raiz} não é uma pasta (link?).`);
  const soma = createHash('sha256');
  let arquivos = 0;
  /** @param {string} pasta */
  const visitar = (pasta) => {
    for (const nome of readdirSync(pasta).sort()) {
      const caminho = join(pasta, nome);
      const relativo = relative(raiz, caminho).split('\\').join('/');
      const info = lstatSync(caminho);
      if (info.isDirectory()) visitar(caminho);
      else if (info.isFile()) {
        soma.update(`F ${relativo}\0${info.size}\0`);
        soma.update(readFileSync(caminho));
        arquivos += 1;
      } else throw new Error(`${relativo} não é arquivo nem pasta (link?).`);
    }
  };
  visitar(raiz);
  if (arquivos === 0) throw new Error(`${raiz} não tem nenhum arquivo.`);
  return soma.digest('hex');
}

try {
  const modo = process.argv[2];
  if (modo !== undefined && modo !== 'conferir')
    throw new Error(`modo desconhecido "${modo}"; use conferir ou nenhum.`);
  const pasta = process.env.PASTA_DO_DIST ?? '';
  if (pasta === '') throw new Error('falta a pasta do dist/ (PASTA_DO_DIST).');
  const soma = somar(pasta);
  if (modo === 'conferir') {
    const esperada = process.env.SOMA_DO_DIST ?? '';
    if (!/^[0-9a-f]{64}$/.test(esperada))
      throw new Error('falta a soma gravada pela conferência do build (SOMA_DO_DIST).');
    if (soma !== esperada)
      throw new Divergencia('o dist/ mudou depois da conferência; não é o build aprovado.');
    console.log(`${pasta}: igual ao que a conferência aprovou.`);
  } else console.log(`soma=${soma}`);
} catch (erro) {
  if (erro instanceof Divergencia) console.error(`soma do dist/: ${erro.message}`);
  else console.error(`soma do dist/: não deu para conferir, ${mensagem(erro)}`);
  process.exitCode = 2;
}
